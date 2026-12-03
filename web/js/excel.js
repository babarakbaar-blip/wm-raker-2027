window.WMExcel = {
  exportWorkbook(divisions, programs) {
    const U = window.WMUtils;
    const divMap = {};
    divisions.forEach(d => { divMap[d.code] = d.name; });
    const progMap = {};
    programs.forEach(p => { progMap[p.id] = p; });

    const statusTxt = { approve: 'Approve', revisi: 'Revisi', reject: 'Reject', pending: 'Belum Diputuskan' };
    const rows = programs.map(p => ({
      'ID': U.safeExcelCell(p.id),
      'Tipe': p.parent_id ? 'Sub-Program' : 'Program Utama',
      'Program Induk': U.safeExcelCell(p.parent_id && progMap[p.parent_id] ? progMap[p.parent_id].title : '-'),
      'Divisi': U.safeExcelCell(divMap[p.division_code] || p.division_code),
      'Judul Program': U.safeExcelCell(p.title),
      'Kategori': U.safeExcelCell(p.category),
      'Kuartal / Start Q': U.safeExcelCell(p.quarter || 'Belum diisi'),
      'Frekuensi Recurring': p.category === 'Recurring' ? U.safeExcelCell(p.recur_freq || 'Belum diisi') : '-',
      'Keterangan Timeline': U.safeExcelCell(p.timeline_note || '-'),
      'Tujuan Singkat': U.safeExcelCell(p.objective),
      'Komentar Divisi': U.safeExcelCell(p.div_comment || ''),
      'Keputusan BOD': statusTxt[p.bod_status] || 'Belum Diputuskan',
      'Catatan BOD': U.safeExcelCell(p.bod_note || ''),
      'Diputuskan Oleh': U.safeExcelCell(p.decided_by || '-')
    }));

    const recapDiv = divisions.map(d => {
      const list = programs.filter(p => p.division_code === d.code);
      return {
        'Divisi': d.name,
        'Total': list.length,
        'Approve': list.filter(p => p.bod_status === 'approve').length,
        'Revisi': list.filter(p => p.bod_status === 'revisi').length,
        'Reject': list.filter(p => p.bod_status === 'reject').length,
        'Pending': list.filter(p => p.bod_status === 'pending').length
      };
    });

    const dateStr = new Date().toISOString().slice(0, 10);
    if (window.XLSX) {
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Keputusan BOD');
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(recapDiv), 'Rekap Divisi');
      XLSX.writeFile(wb, `WM_Center_Raker_2027_${dateStr}.xlsx`);
      U.showToast('File Excel (.xlsx) berhasil diunduh.');
      return;
    }

    // Fallback CSV
    const headers = Object.keys(rows[0] || {});
    const csv = '\uFEFF' + [headers, ...rows.map(r => headers.map(h => r[h]))]
      .map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `WM_Center_Raker_2027_${dateStr}.csv`;
    a.click();
    U.showToast('File CSV berhasil diunduh.');
  }
};
