# Report PDF build

Builds `../CipherHall-Project-Report.pdf`, the designed print version of the project report.

1. Fill in `report.config.json`: group number, instructor, semester, member names and registration numbers, URLs. Optionally list screenshot paths for Appendix B (Postman) and Appendix C (GitHub).
2. Run:

```bash
npm install
npm run build
```

Needs Node 20+, Microsoft Edge or Google Chrome (set `CHROME_PATH` if neither is in the usual place), and Python with PyMuPDF (`pip install pymupdf`) for the page numbers on the contents page.

`report.md` is the report text, exported from the shared report doc; `report.css` is the print design; figures come from `../figures`.
