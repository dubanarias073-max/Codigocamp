// Arte sencillo de los eventos locos de la ciudad.
export function eventoSVG(tipo) {
  const base = 'width="96" height="96" viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg"';
  const dibujos = {
    vaca: '<ellipse cx="48" cy="58" rx="31" ry="20" fill="#f8fafc" stroke="#1e293b" stroke-width="4"/><circle cx="73" cy="40" r="17" fill="#f8fafc" stroke="#1e293b" stroke-width="4"/><circle cx="68" cy="38" r="4" fill="#1e293b"/><circle cx="78" cy="38" r="4" fill="#1e293b"/><path d="M62 48h22" stroke="#1e293b" stroke-width="4"/><rect x="26" y="72" width="8" height="16" rx="3" fill="#1e293b"/><rect x="64" y="72" width="8" height="16" rx="3" fill="#1e293b"/>',
    ovni: '<ellipse cx="48" cy="52" rx="38" ry="14" fill="#64748b" stroke="#1e293b" stroke-width="4"/><path d="M30 49c3-19 33-19 36 0" fill="#22d3ee" stroke="#1e293b" stroke-width="4"/><circle cx="48" cy="63" r="5" fill="#fde047"/><circle cx="27" cy="63" r="5" fill="#fde047"/><circle cx="69" cy="63" r="5" fill="#fde047"/>',
    aspiradora: '<rect x="19" y="39" width="58" height="38" rx="19" fill="#38bdf8" stroke="#1e293b" stroke-width="4"/><circle cx="34" cy="58" r="9" fill="#f8fafc" stroke="#1e293b" stroke-width="4"/><circle cx="62" cy="58" r="9" fill="#f8fafc" stroke="#1e293b" stroke-width="4"/><circle cx="34" cy="58" r="3" fill="#1e293b"/><circle cx="62" cy="58" r="3" fill="#1e293b"/>',
    payaso: '<circle cx="48" cy="27" r="16" fill="#fef3c7" stroke="#1e293b" stroke-width="4"/><circle cx="42" cy="25" r="3" fill="#1e293b"/><circle cx="54" cy="25" r="3" fill="#1e293b"/><circle cx="48" cy="35" r="5" fill="#ef4444"/><circle cx="48" cy="70" r="17" fill="#f8fafc" stroke="#1e293b" stroke-width="5"/><path d="M31 57l-10 13M65 57l10 13" stroke="#ef4444" stroke-width="7"/>',
    pizza: '<path d="M18 20l61 15-35 45z" fill="#fde68a" stroke="#1e293b" stroke-width="4"/><circle cx="47" cy="42" r="6" fill="#ef4444"/><circle cx="61" cy="55" r="5" fill="#ef4444"/><circle cx="38" cy="64" r="5" fill="#22c55e"/>',
    billetera: '<rect x="18" y="27" width="60" height="42" rx="8" fill="#b45309" stroke="#1e293b" stroke-width="4"/><rect x="52" y="38" width="22" height="20" rx="5" fill="#fde68a" stroke="#1e293b" stroke-width="3"/><circle cx="63" cy="48" r="4" fill="#22c55e"/>',
    dinosaurio: '<path d="M20 67c0-25 12-43 30-43 14 0 24 10 26 26l10 8-15 8c-9 14-35 17-51 1z" fill="#86efac" stroke="#1e293b" stroke-width="4"/><circle cx="65" cy="39" r="3" fill="#1e293b"/><path d="M74 48l10 3" stroke="#1e293b" stroke-width="4"/><path d="M25 69l-8 16M56 70l7 15" stroke="#1e293b" stroke-width="7"/>',
    cajero_loco: '<rect x="21" y="14" width="54" height="68" rx="8" fill="#94a3b8" stroke="#1e293b" stroke-width="4"/><rect x="29" y="24" width="38" height="24" rx="3" fill="#0ea5e9"/><rect x="34" y="58" width="28" height="12" rx="3" fill="#1e293b"/><circle cx="48" cy="76" r="3" fill="#fde047"/>'
  };
  return `<svg ${base} role="img" aria-label="${tipo}">${dibujos[tipo] || dibujos.billetera}</svg>`;
}
