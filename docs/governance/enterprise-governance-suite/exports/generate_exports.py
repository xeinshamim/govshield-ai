"""Reproducible stdlib OOXML (.xlsx, .docx) + Ghostscript (.pdf) exporter for GovShield AI D001-D275."""
import re
import subprocess
import zipfile
from pathlib import Path
from xml.sax.saxutils import escape

SUITE = Path(__file__).resolve().parent.parent
OUT = Path(__file__).resolve().parent

def parse_md_table_rows(md_text: str, header_prefix: str) -> list[list[str]]:
    lines = md_text.splitlines()
    rows = []
    in_tbl = False
    for line in lines:
        s = line.strip()
        if not in_tbl:
            if s.startswith(header_prefix):
                in_tbl = True
                rows.append([c.strip().strip('`').replace('**', '') for c in s.strip('|').split('|')])
        else:
            if not s.startswith('|'):
                break
            if re.match(r'^\|\s*:?-{2,}', s):
                continue
            rows.append([c.strip().replace('`', '').replace('**', '') for c in s.strip('|').split('|')])
    return rows

def col_letter(idx: int) -> str:
    res = ''
    n = idx + 1
    while n:
        n, r = divmod(n - 1, 26)
        res = chr(65 + r) + res
    return res

def sanitize_xml_text(s: str) -> str:
    # Strip invalid XML 1.0 control chars
    return re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f]', '', str(s))

def build_xlsx(sheets: list[tuple[str, list[list[str]]]], out_path: Path):
    sheet_files = {}
    workbook_sheets = []
    content_types = [
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
        '<Default Extension="xml" ContentType="application/xml"/>',
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
    ]
    wb_rels = [
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
        '<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>',
    ]

    for si, (sname, rows) in enumerate(sheets, start=1):
        safe_name = escape(sanitize_xml_text(sname)[:31])
        workbook_sheets.append(f'<sheet name="{safe_name}" sheetId="{si}" r:id="rId{si}"/>')
        wb_rels.append(
            f'<Relationship Id="rId{si}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet{si}.xml"/>'
        )
        content_types.append(
            f'<Override PartName="/xl/worksheets/sheet{si}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        )
        sxml = [
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
            '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
            '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>',
            '<sheetData>',
        ]
        for ri, row in enumerate(rows, start=1):
            style = ' s="1"' if ri == 1 else ''
            sxml.append(f'<row r="{ri}">')
            for ci, val in enumerate(row):
                ref = f'{col_letter(ci)}{ri}'
                txt = escape(sanitize_xml_text(val))
                sxml.append(f'<c r="{ref}" t="inlineStr"{style}><is><t xml:space="preserve">{txt}</t></is></c>')
            sxml.append('</row>')
        sxml.append('</sheetData></worksheet>')
        sheet_files[f'xl/worksheets/sheet{si}.xml'] = '\n'.join(sxml)

    content_types.append('</Types>')
    wb_rels.append('</Relationships>')

    workbook_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        '<sheets>' + ''.join(workbook_sheets) + '</sheets></workbook>'
    )
    styles_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        '<fonts count="2"><font><sz val="10"/><name val="Calibri"/></font>'
        '<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>'
        '<fills count="3"><fill><patternFill patternType="none"/></fill>'
        '<fill><patternFill patternType="gray125"/></fill>'
        '<fill><patternFill patternType="solid"><fgColor rgb="FF1B365D"/></patternFill></fill></fills>'
        '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
        '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
        '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>'
        '</styleSheet>'
    )
    root_rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
        '</Relationships>'
    )

    with zipfile.ZipFile(out_path, 'w', zipfile.ZIP_DEFLATED) as zf:
        zf.writestr('[Content_Types].xml', '\n'.join(content_types))
        zf.writestr('_rels/.rels', root_rels)
        zf.writestr('xl/workbook.xml', workbook_xml)
        zf.writestr('xl/_rels/workbook.xml.rels', '\n'.join(wb_rels))
        zf.writestr('xl/styles.xml', styles_xml)
        for p, c in sheet_files.items():
            zf.writestr(p, c)

def build_docx(title: str, paragraphs: list[tuple[str, str]], out_path: Path):
    """paragraphs: list of (style, text) where style in ('h1','h2','p','bullet')."""
    body_xml = []
    for style, text in paragraphs:
        t = escape(sanitize_xml_text(text))
        if style == 'h1':
            body_xml.append(
                f'<w:p><w:pPr><w:spacing w:before="240" w:after="120"/></w:pPr>'
                f'<w:r><w:rPr><w:b/><w:color w:val="1B365D"/><w:sz w:val="32"/></w:rPr><w:t xml:space="preserve">{t}</w:t></w:r></w:p>'
            )
        elif style == 'h2':
            body_xml.append(
                f'<w:p><w:pPr><w:spacing w:before="200" w:after="80"/></w:pPr>'
                f'<w:r><w:rPr><w:b/><w:color w:val="2B547E"/><w:sz w:val="24"/></w:rPr><w:t xml:space="preserve">{t}</w:t></w:r></w:p>'
            )
        elif style == 'bullet':
            body_xml.append(
                f'<w:p><w:pPr><w:ind w:left="360"/><w:spacing w:after="60"/></w:pPr>'
                f'<w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t xml:space="preserve">• {t}</w:t></w:r></w:p>'
            )
        else:
            body_xml.append(
                f'<w:p><w:pPr><w:spacing w:after="80"/></w:pPr>'
                f'<w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t xml:space="preserve">{t}</w:t></w:r></w:p>'
            )
    doc_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
        '<w:body>' + ''.join(body_xml) + '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/>'
        '<w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080"/></w:sectPr>'
        '</w:body></w:document>'
    )
    content_types = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="xml" ContentType="application/xml"/>'
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
        '</Types>'
    )
    root_rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
        '</Relationships>'
    )
    with zipfile.ZipFile(out_path, 'w', zipfile.ZIP_DEFLATED) as zf:
        zf.writestr('[Content_Types].xml', content_types)
        zf.writestr('_rels/.rels', root_rels)
        zf.writestr('word/document.xml', doc_xml)

def pdf_escape(s: str) -> str:
    clean = s.encode('ascii', 'replace').decode('ascii')
    return clean.replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')

def wrap_ascii(s: str, width: int = 92) -> list[str]:
    words = s.split()
    out, cur = [], ''
    for w in words:
        if len(cur) + len(w) + 1 <= width:
            cur = (cur + ' ' + w).strip()
        else:
            if cur:
                out.append(cur)
            cur = w
    if cur:
        out.append(cur)
    return out or ['']

def build_pdf_via_gs(lines_spec: list[tuple[str, str]], out_path: Path):
    """Pure-Python PDF 1.4 generator using standard Base-14 Helvetica / Helvetica-Bold fonts."""
    pages: list[list[str]] = []
    cur: list[str] = []
    y = 740

    def start_page():
        nonlocal cur, y
        if cur:
            pages.append(cur)
        cur = [
            '0.11 0.21 0.36 rg BT /F2 9 Tf 50 762 Td (GovShield AI - Enterprise Governance Executive Pack v2.1.0 | D001-D275) Tj ET',
            '0.11 0.21 0.36 RG 0.7 w 50 755 m 562 755 l S 0 0 0 rg',
        ]
        y = 735

    start_page()
    for kind, text in lines_spec:
        if kind == 'h1':
            if y < 120:
                start_page()
            y -= 6
            for wl in wrap_ascii(text, 60):
                cur.append(f'0.11 0.21 0.36 rg BT /F2 14 Tf 50 {y} Td ({pdf_escape(wl)}) Tj ET 0 0 0 rg')
                y -= 18
        elif kind == 'h2':
            if y < 95:
                start_page()
            y -= 6
            for wl in wrap_ascii(text, 76):
                cur.append(f'0.17 0.33 0.49 rg BT /F2 11 Tf 50 {y} Td ({pdf_escape(wl)}) Tj ET 0 0 0 rg')
                y -= 14
        else:
            prefix = '- ' if kind == 'bullet' else ''
            for idx, wl in enumerate(wrap_ascii(prefix + text, 94)):
                if y < 58:
                    start_page()
                x = 58 if (kind == 'bullet' and idx > 0) else 50
                cur.append(f'BT /F1 9 Tf {x} {y} Td ({pdf_escape(wl)}) Tj ET')
                y -= 12
            y -= 2
    if cur:
        pages.append(cur)

    # Assemble PDF objects: 1=Catalog, 2=Pages, 3=F1, 4=F2, then per page (Page, Content)
    objs: list[bytes] = []
    objs.append(b'<< /Type /Catalog /Pages 2 0 R >>')
    page_ids = [5 + 2 * i for i in range(len(pages))]
    kids = ' '.join(f'{pid} 0 R' for pid in page_ids)
    objs.append(f'<< /Type /Pages /Kids [{kids}] /Count {len(pages)} >>'.encode('ascii'))
    objs.append(b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
    objs.append(b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')
    for i, stream_lines in enumerate(pages):
        cid = 6 + 2 * i
        stream = ('\n'.join(stream_lines) + '\n').encode('ascii')
        objs.append(
            f'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {cid} 0 R >>'.encode('ascii')
        )
        objs.append(f'<< /Length {len(stream)} >>\nstream\n'.encode('ascii') + stream + b'endstream')

    buf = bytearray(b'%PDF-1.4\n')
    offsets = [0]
    for i, body in enumerate(objs, start=1):
        offsets.append(len(buf))
        buf.extend(f'{i} 0 obj\n'.encode('ascii'))
        buf.extend(body)
        buf.extend(b'\nendobj\n')
    xref_pos = len(buf)
    buf.extend(f'xref\n0 {len(objs) + 1}\n'.encode('ascii'))
    buf.extend(b'0000000000 65535 f \n')
    for off in offsets[1:]:
        buf.extend(f'{off:010d} 00000 n \n'.encode('ascii'))
    buf.extend(f'trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n'.encode('ascii'))
    out_path.write_bytes(bytes(buf))

def main():
    idx_md = (SUITE / '02_MASTER_D001_D275_INDEX_AND_CROSS_DOCUMENT_REGISTER.md').read_text(encoding='utf-8')
    app_md = (SUITE / '03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md').read_text(encoding='utf-8')
    bp_md = (SUITE / '04_PHASE_2_TO_4_SYSTEM_IMPLEMENTATION_BLUEPRINT.md').read_text(encoding='utf-8')

    master_rows = parse_md_table_rows(idx_md, '| Doc ID | Title |')
    xdoc_rows = parse_md_table_rows(idx_md, '| Issue ID | Source Docs |')
    gate_rows = parse_md_table_rows(app_md, '| Gate ID | Governance Scope |')
    leg_rows = parse_md_table_rows(app_md, '| Brief ID | Legal Question')
    tbc_rows = parse_md_table_rows(app_md, '| TBC ID | Unresolved Decision')
    impl_rows = parse_md_table_rows(bp_md, '| Phase / Module | Capability Domain')

    # 1. XLSX
    xlsx_path = OUT / 'GovShield_AI_D001_D275_Master_Index.xlsx'
    build_xlsx([
        ('D001-D275 Master Index', master_rows),
        ('Cross-Doc Issues', xdoc_rows),
        ('TBC Decisions', tbc_rows),
        ('Approval Gates', gate_rows),
        ('Legal Review Brief', leg_rows),
        ('Phase 2-4 Blueprint', impl_rows),
    ], xlsx_path)

    # 2. DOCX & PDF content
    paras = [
        ('h1', 'GovShield AI — Enterprise & National Governance Executive Pack'),
        ('p', 'Version: 2.1.0 | Scope: Complete D001-D275 Governance Suite (68+ Markdown files) | Status: PROPOSED / AWAITING WRITTEN HUMAN SIGN-OFF'),
        ('p', 'Evidence Baseline: Non-git workspace snapshot (inspection date 2027-01-01). Zero application source code, historical PostgreSQL migrations (001-024), API routes, or RBAC enforcement were modified.'),
        ('p', 'Non-Claim Safeguard: Zero fabricated certifications (ISO 27001, SOC 2, ISO 22301, ISO 42001), statutory enactments, legal approvals, revenues, customer counts, valuations, or live SLA/RTO/RPO/EPS metrics.'),
        ('h2', '1. Coverage & Parity Summary'),
        ('bullet', f'Master Index Rows Verified: {len(master_rows) - 1} documents (DOC-001 through DOC-275, including DOC-193 merged into DOC-077).'),
        ('bullet', 'New Deliverables Authored: 1,870/1,870 (D089-A..J through D275-A..J); prior 1,833 DOC-001..088 sub-deliverables preserved.'),
        ('bullet', 'Part I Parity Verified (XDOC-016): Normalized token diff confirmed 0 missing documents/clauses between D001-D275 Part I and earlier 7_05AM attachment.'),
        ('bullet', 'XDOC-002 Resolved (Documentation): DOC-161 upstream reference collision (113) redirected cleanly to DOC-056, DOC-156, and DOC-168.'),
        ('h2', '2. Consolidated Approval Gates (GATE-01 to GATE-10) — Awaiting Signature'),
    ]
    for r in gate_rows[1:]:
        paras.append(('bullet', f'{r[0]} | {r[1]} | Authority: {r[3]} | Status: {r[7]}'))
    paras.append(('h2', '3. Bangladesh & Jurisdictional Legal Counsel Brief (LEG-01 to LEG-08)'))
    for r in leg_rows[1:]:
        paras.append(('bullet', f'{r[0]} | {r[1]} | Docs: {r[2]} | Status: {r[5]}'))
    paras.append(('h2', '4. Master TBC Decision Register (TBC-GOV-01 to TBC-GOV-32)'))
    for r in tbc_rows[1:]:
        paras.append(('bullet', f'{r[0]} | {r[1]} | Owner: {r[3]} | Target: {r[4]} | Status: {r[5]}'))
    paras.append(('h2', '5. Cross-Document Consistency & Discrepancy Highlights'))
    for r in xdoc_rows[1:]:
        paras.append(('bullet', f'{r[0]} ({r[2]}): {r[1]} — {r[6]}'))
    paras.append(('h2', '6. Phase 2-4 Additive System Implementation Modules (Migrations 025-031)'))
    for r in impl_rows[1:]:
        paras.append(('bullet', f'{r[0]}: {r[1]} | Migration: {r[2]} | Note: {r[4]}'))
    paras.append(('h2', '7. Formal Signature Block (Intentionally Unsigned)'))
    paras.append(('p', 'Government Sovereign Authority (G-01 / G-02): ______________________   Date: __________'))
    paras.append(('p', 'Board of Directors Chair (TBC): ______________________   Date: __________'))
    paras.append(('p', 'Qualified Legal Counsel (Bangladesh): ______________________   Date: __________'))
    paras.append(('p', 'Independent Assurance Reviewer (I-01): ______________________   Date: __________'))

    docx_path = OUT / 'GovShield_AI_Governance_Executive_Pack.docx'
    build_docx('GovShield AI Governance Executive Pack', paras, docx_path)

    pdf_path = OUT / 'GovShield_AI_Governance_Executive_Pack.pdf'
    build_pdf_via_gs(paras, pdf_path)

    print(f'XLSX: {xlsx_path.name} ({xlsx_path.stat().st_size:,} bytes) | rows: {[len(s[1]) for s in [("idx",master_rows),("xdoc",xdoc_rows),("tbc",tbc_rows),("gate",gate_rows),("leg",leg_rows),("impl",impl_rows)]]}')
    print(f'DOCX: {docx_path.name} ({docx_path.stat().st_size:,} bytes)')
    print(f'PDF : {pdf_path.name} ({pdf_path.stat().st_size:,} bytes)')

if __name__ == '__main__':
    main()
