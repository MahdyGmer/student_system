import ExcelJS from 'exceljs';
import { apiCall, getToken } from '@/services/api';
import {
    Document,
    Packer,
    Paragraph,
    Table,
    TableCell,
    TableRow,
    WidthType,
    BorderStyle,
    AlignmentType,
    TextRun,
    HeadingLevel,
    TableLayoutType
} from 'docx';

/**
 * Export tabular data to a beautifully styled Excel spreadsheet.
 * Supports RTL layout and custom column widths.
 */
export async function exportToExcel(
    title: string,
    headers: string[],
    rows: any[][],
    fileName: string
) {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet(title, {
        views: [{ rightToLeft: true }]
    });

    // Add Title Block
    worksheet.mergeCells('A1:' + String.fromCharCode(65 + headers.length - 1) + '1');
    const titleCell = worksheet.getCell('A1');
    titleCell.value = title;
    titleCell.font = { name: 'Arial', size: 16, bold: true, color: { argb: 'FFFFFF' } };
    titleCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: '1E293B' } // primary-navy equivalent
    };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    worksheet.getRow(1).height = 40;

    // Add empty row
    worksheet.addRow([]);

    // Add Headers Row
    const headerRow = worksheet.addRow(headers);
    headerRow.height = 28;
    headerRow.eachCell((cell) => {
        cell.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFF' } };
        cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: '0284C7' } // accent-blue equivalent
        };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        cell.border = {
            top: { style: 'thin', color: { argb: 'CBD5E1' } },
            left: { style: 'thin', color: { argb: 'CBD5E1' } },
            bottom: { style: 'medium', color: { argb: '1E293B' } },
            right: { style: 'thin', color: { argb: 'CBD5E1' } }
        };
    });

    // Add Data Rows
    rows.forEach((rowData) => {
        const row = worksheet.addRow(rowData);
        row.height = 22;
        row.eachCell((cell) => {
            cell.font = { name: 'Arial', size: 10 };
            cell.alignment = { horizontal: 'right', vertical: 'middle' };
            cell.border = {
                top: { style: 'thin', color: { argb: 'F1F5F9' } },
                left: { style: 'thin', color: { argb: 'E2E8F0' } },
                bottom: { style: 'thin', color: { argb: 'F1F5F9' } },
                right: { style: 'thin', color: { argb: 'E2E8F0' } }
            };
        });
    });

    // Auto-fit Columns
    worksheet.columns.forEach((column) => {
        let maxLen = 12;
        if (column && column.eachCell) {
            column.eachCell({ includeEmpty: false }, (cell) => {
                const valStr = cell.value ? String(cell.value) : '';
                if (valStr.length > maxLen) {
                    maxLen = valStr.length;
                }
            });
        }
        column.width = maxLen + 4;
    });

    // Write file
    const buffer = await workbook.xlsx.writeBuffer();
    const token = getToken();
    await apiCall('cmd_save_file', {
        token,
        default_name: `${fileName}.xlsx`,
        extension: 'xlsx',
        filter_name: 'Excel Files',
        contents: Array.from(new Uint8Array(buffer))
    });
}

/**
 * Export tabular data to a clean Word document.
 * Supports RTL tables and paragraphs.
 */
export async function exportToWord(
    title: string,
    headers: string[],
    rows: any[][],
    fileName: string
) {
    // Word document table cells
    const headerCells = headers.map(
        (h) =>
            new TableCell({
                width: { size: 100 / headers.length, type: WidthType.PERCENTAGE },
                shading: { fill: '0284C7' },
                children: [
                    new Paragraph({
                        alignment: AlignmentType.CENTER,
                        bidirectional: true,
                        children: [
                            new TextRun({
                                text: h,
                                bold: true,
                                color: 'FFFFFF',
                                size: 22,
                                font: 'Arial'
                            })
                        ]
                    })
                ]
            })
    );

    const tableRows = [
        new TableRow({
            children: headerCells
        })
    ];

    rows.forEach((rowData) => {
        const dataCells = rowData.map(
            (val) =>
                new TableCell({
                    width: { size: 100 / headers.length, type: WidthType.PERCENTAGE },
                    shading: { fill: 'F8FAFC' },
                    borders: {
                        top: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' },
                        bottom: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' },
                        left: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' },
                        right: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' }
                    },
                    children: [
                        new Paragraph({
                            alignment: AlignmentType.RIGHT,
                            bidirectional: true,
                            children: [
                                new TextRun({
                                    text: val ? String(val) : '—',
                                    size: 20,
                                    font: 'Arial'
                                })
                            ]
                        })
                    ]
                })
        );

        tableRows.push(
            new TableRow({
                children: dataCells
            })
        );
    });

    const doc = new Document({
        sections: [
            {
                properties: {},
                children: [
                    new Paragraph({
                        alignment: AlignmentType.CENTER,
                        heading: HeadingLevel.HEADING_1,
                        bidirectional: true,
                        spacing: { after: 300 },
                        children: [
                            new TextRun({
                                text: title,
                                bold: true,
                                color: '1E293B',
                                font: 'Arial',
                                size: 32
                            })
                        ]
                    }),
                    new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        bidirectional: true,
                        spacing: { after: 400 },
                        children: [
                            new TextRun({
                                text: `تاريخ استخراج التقرير: ${new Date().toLocaleDateString('ar-SD')}`,
                                size: 18,
                                font: 'Arial',
                                color: '64748B'
                            })
                        ]
                    }),
                    new Table({
                        alignment: AlignmentType.CENTER,
                        layout: TableLayoutType.FIXED,
                        width: { size: 100, type: WidthType.PERCENTAGE },
                        rows: tableRows
                    })
                ]
            }
        ]
    });

    const blob = await Packer.toBlob(doc);
    const buffer = await blob.arrayBuffer();
    const token = getToken();
    await apiCall('cmd_save_file', {
        token,
        default_name: `${fileName}.docx`,
        extension: 'docx',
        filter_name: 'Word Documents',
        contents: Array.from(new Uint8Array(buffer))
    });
}
