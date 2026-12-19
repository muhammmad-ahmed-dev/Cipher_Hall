/*
 * Where the background's full-size frames come from. Both sources are told which frame the reader is
 * at with focus(), and then download and decode around it, putting the results on the screen
 * (lib/screen.js), which holds them as textures.
 * The film is H.264 in short segments, decoded through WebCodecs. Browsers without WebCodecs, and
 * visits where the segments cannot be read, get the older set of still pictures.
 */
import { FILM, segmentFrames } from './frames'

/** Decoded frames kept ahead of the scroll direction and behind it. */
const AHEAD = 12
const BEHIND = 6
/** Below this many bytes per millisecond (about 2.5 Mbit/s) only nearby segments are fetched. */
const SLOW = 300

const startsSlow = () => {
  const c = navigator.connection
  return /2g|3g/.test(c?.effectiveType ?? '') || (c?.downlink ?? 10) < 2
}

/**
 * Keeps downloads going for whichever missing file is closest to the reader. `read` turns the bytes
 * into what is kept, and throws when they are not what was expected. `onBroken` hears about files
 * the server does not have or that cannot be read, which trying again would not fix.
 */
function downloader({ count, url, lanes, single, signal, read, onFile, onBroken }) {
  const files = new Map()
  const busy = new Set()
  let active = 0
  let at = 0
  let nearby = 0
  let rate = startsSlow() ? SLOW / 2 : SLOW * 4
  const state = {
    files,
    get slow() {
      return rate < SLOW
    },
    /** `at` is the file the reader is in; on a slow connection only its neighbours are fetched. */
    focus(file, around) {
      at = file
      nearby = around
      pump()
    },
  }
  const pump = () => {
    const reach = single ? 1 : state.slow ? nearby + 1 : count
    while (active < (state.slow ? 2 : lanes)) {
      let pick = -1
      for (let d = 0; d < reach && pick < 0; d++) {
        pick = [at + d, at - d].find((i) => i >= 0 && i < count && !files.has(i) && !busy.has(i)) ?? -1
      }
      if (pick < 0) return
      const i = pick
      busy.add(i)
      active += 1
      const t0 = performance.now()
      const sharing = active
      fetch(url(i), { signal })
        .then(async (res) => {
          if (!res.ok) throw new TypeError(`${url(i)} answered ${res.status}`, { cause: 'server' })
          const data = await res.arrayBuffer()
          const kept = read(data)
          // Several downloads share the line, so one of them sees only its part of the speed.
          rate += ((data.byteLength / (performance.now() - t0)) * sharing - rate) * 0.3
          files.set(i, kept)
          busy.delete(i)
          onFile(i)
        })
        // A dropped connection: leave this file for a few seconds, then allow it again.
        .catch((error) => {
          if (signal.aborted) return
          setTimeout(() => busy.delete(i), 3000)
          if (error.cause) onBroken?.(error)
        })
        .finally(() => {
          active -= 1
          if (!signal.aborted) pump()
        })
    }
  }
  return state
}

/**
 * The decoder settings to use, or null when this browser cannot decode the film. Software decoding
 * runs on its own threads. Hardware decoding is faster per frame, but on integrated graphics it
 * blocks everything else that draws, so scrolling dropped to 10 frames a second with it.
 */
export async function decoderFor(set) {
  if (!('VideoDecoder' in window) || !('EncodedVideoChunk' in window)) return null
  const base = { codec: set.codec, codedWidth: set.film[0], codedHeight: set.film[1], optimizeForLatency: true }
  for (const config of [{ ...base, hardwareAcceleration: 'prefer-software' }, base]) {
    try {
      if ((await VideoDecoder.isConfigSupported(config)).supported) return config
    } catch {
      // This browser does not know the setting. Try the next one.
    }
  }
  return null
}

export function videoFilm({ set, config, screen, signal, keep, onFrame, onFile, onFail }) {
  const { GOP, SEGMENT, COUNT } = FILM
  let at = 0
  let dir = 1
  let working = false
  let made = 0 // frames the decoder has given back
  const from = () => Math.max(0, at - (dir > 0 ? BEHIND : AHEAD))
  const to = () => Math.min(COUNT - 1, at + (dir > 0 ? AHEAD : BEHIND))
  const inWindow = (i) => i >= from() && i <= to()

  // Browsers take the decoder back from a page left in the background, so a lost one is replaced.
  // Only when several in a row produce nothing is the film given up.
  let lost = 0
  let decoder = null
  const openDecoder = () => {
    decoder = new VideoDecoder({
      output(frame) {
        const i = Math.round(frame.timestamp / 1000)
        made += 1
        if (!signal.aborted && !screen.has(i) && inWindow(i)) {
          try {
            screen.put(i, frame)
            lost = 0
            onFrame(i)
          } catch {
            made -= 1
          }
        }
        // The decoder owns only a few buffers and waits until they come back.
        frame.close()
      },
      error: () => {},
    })
    decoder.configure(config)
  }

  const net = downloader({
    count: COUNT / SEGMENT,
    url: (s) => `${set.segments}/${String(s).padStart(2, '0')}.bin`,
    lanes: 6,
    signal,
    read: segmentFrames,
    onBroken: onFail,
    onFile() {
      onFile(net.files.size, COUNT / SEGMENT)
      decode()
    },
  })

  /** The closest group of frames that is downloaded and still has frames missing, ahead first. */
  const nextGroup = () => {
    const here = Math.floor(at / GOP)
    for (const g of [here, here + dir, here - dir, here + 2 * dir]) {
      if (g < 0 || g >= COUNT / GOP || !net.files.has(Math.floor((g * GOP) / SEGMENT))) continue
      for (let i = g * GOP; i < (g + 1) * GOP; i++) if (inWindow(i) && !screen.has(i)) return g
    }
    return -1
  }

  async function decode() {
    if (working || signal.aborted || document.hidden) return
    working = true
    try {
      for (let g = nextGroup(); g >= 0 && !signal.aborted; g = nextGroup()) {
        if (decoder?.state !== 'configured') openDecoder()
        const start = g * GOP
        made = 0
        const units = net.files.get(Math.floor(start / SEGMENT))
        for (let k = 0; k < GOP; k++) {
          // Frames past the window are not needed yet, and nothing needed depends on them.
          if (k && start + k > to()) break
          decoder.decode(new EncodedVideoChunk({ type: k ? 'delta' : 'key', timestamp: (start + k) * 1000, duration: 1000, data: units[(start % SEGMENT) + k] }))
        }
        await decoder.flush()
        if (!made) throw new Error('The decoder returned no frames')
        screen.trim(from() - 4, to() + 4, keep)
      }
    } catch (error) {
      if (decoder && decoder.state !== 'closed') decoder.close()
      lost += 1
      if (lost > 3 && !signal.aborted) onFail(error)
      else if (!signal.aborted) setTimeout(decode, 300)
    }
    working = false
  }

  return {
    count: COUNT,
    get slow() {
      return net.slow
    },
    focus(frame, direction) {
      at = Math.round(frame)
      if (direction) dir = direction
      screen.trim(from() - 4, to() + 4, keep)
      net.focus(Math.floor(at / SEGMENT), 1)
      decode()
    },
    close() {
      if (decoder && decoder.state !== 'closed') decoder.close()
      screen.clear()
    },
  }
}

/** The still pictures, for browsers that cannot decode the film and for a single still. */
export function pictureFilm({ set, screen, signal, keep, only, onFrame, onFile }) {
  const busy = new Set()
  let at = 0
  const net = downloader({
    count: set.count,
    url: (i) => `${set.dir}/${String(i).padStart(3, '0')}.webp`,
    lanes: 8,
    single: only,
    read: (data) => new Blob([data], { type: 'image/webp' }),
    signal,
    onFile() {
      onFile(net.files.size, set.count)
      decode()
    },
  })
  function decode() {
    for (let d = 0; d <= AHEAD && busy.size < 3; d++) {
      for (const i of [at + d, at - d]) {
        if (!net.files.has(i) || screen.has(i) || busy.has(i)) continue
        busy.add(i)
        createImageBitmap(net.files.get(i))
          .then((picture) => {
            if (!signal.aborted) {
              screen.put(i, picture)
              onFrame(i)
            }
            picture.close()
          })
          .catch(() => net.files.delete(i))
          .finally(() => {
            busy.delete(i)
            if (!signal.aborted) decode()
          })
      }
    }
  }
  return {
    count: set.count,
    get slow() {
      return net.slow
    },
    focus(frame) {
      at = Math.round(frame)
      screen.trim(at - AHEAD - 4, at + AHEAD + 4, keep)
      net.focus(at, AHEAD)
      decode()
    },
    close() {
      screen.clear()
    },
  }
}
