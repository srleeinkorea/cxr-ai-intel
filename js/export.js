// 내보내기: CSV(UTF-8 BOM, 엑셀 호환), Excel(SpreadsheetML 2003 XML — 엑셀에서 바로 열림), JSON
import { toast } from './ui.js';

function download(name, mime, content) {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast(`${name} 내려받기`);
}
const stamp = () => new Date().toISOString().slice(0, 10);

/** cols: [{key, label, get?}] */
export function toRows(items, cols) {
  return items.map(it => cols.map(c => {
    const v = c.get ? c.get(it) : it[c.key];
    if (v == null) return '';
    return Array.isArray(v) ? v.join('; ') : String(v);
  }));
}

export function csv(name, items, cols) {
  const q = s => (/[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const lines = [cols.map(c => q(c.label)).join(','), ...toRows(items, cols).map(r => r.map(q).join(','))];
  download(`${name}_${stamp()}.csv`, 'text/csv;charset=utf-8', '﻿' + lines.join('\r\n'));
}

export function excel(name, sheets) {
  // sheets: [{name, items, cols}]
  const x = s => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  const ws = sheets.map(sh => {
    const rows = toRows(sh.items, sh.cols);
    const cell = v => (v !== '' && !isNaN(v) && !/^0\d/.test(v) && v.length < 15 ? `<Cell><Data ss:Type="Number">${v}</Data></Cell>` : `<Cell><Data ss:Type="String">${x(v)}</Data></Cell>`);
    return `<Worksheet ss:Name="${x(sh.name.slice(0, 31))}"><Table>
<Row ss:StyleID="h">${sh.cols.map(c => `<Cell><Data ss:Type="String">${x(c.label)}</Data></Cell>`).join('')}</Row>
${rows.map(r => `<Row>${r.map(cell).join('')}</Row>`).join('\n')}
</Table><WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel"><FreezePanes/><FrozenNoSplit/><SplitHorizontal>1</SplitHorizontal><TopRowBottomPane>1</TopRowBottomPane></WorksheetOptions></Worksheet>`;
  }).join('\n');
  const doc = `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Styles><Style ss:ID="h"><Font ss:Bold="1"/><Interior ss:Color="#EEF2FB" ss:Pattern="Solid"/></Style></Styles>
${ws}</Workbook>`;
  download(`${name}_${stamp()}.xls`, 'application/vnd.ms-excel', doc);
}

export function json(name, data) {
  download(`${name}_${stamp()}.json`, 'application/json', JSON.stringify(data, null, 2));
}
