'use client';

export const downloadCSV = (filename: string, headers: string[], rows: string[][]) => {
  const escapeField = (field: unknown) => {
    const stringified = String(field || '').replace(/"/g, '""');
    return `"${stringified}"`;
  };

  const csvContent =
    '\uFEFF' +
    [headers.map(escapeField).join(';'), ...rows.map((row) => row.map(escapeField).join(';'))].join(
      '\r\n'
    );

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
