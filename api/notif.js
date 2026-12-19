// Wise Écran — relais des notifications vers l'application ntfy du concepteur.
// Le nom du canal ntfy reste secret : il est lu dans la variable d'environnement NTFY_TOPIC.
const MAX = 160;
const propre = (v) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, MAX) : '');

function numeroInternational(tel) {
  let n = String(tel || '').replace(/[^\d+]/g, '');
  if (!n) return '';
  if (n.startsWith('00')) n = '+' + n.slice(2);
  if (!n.startsWith('+')) {
    if (/^0\d{9}$/.test(n)) n = '+243' + n.slice(1); // numéro congolais écrit 08…
    else if (/^\d{9}$/.test(n)) n = '+243' + n;
    else return '';
  }
  return /^\+\d{8,15}$/.test(n) ? n : '';
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  const sujet = process.env.NTFY_TOPIC;
  if (!sujet) return res.status(500).json({ ok: false, erreur: 'NTFY_TOPIC manquant' });

  let d = req.body;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = null; } }
  if (!d || typeof d !== 'object') return res.status(400).json({ ok: false });
  const type = ['inscription', 'connexion', 'culte'].includes(d.type) ? d.type : '';
  const eglise = propre(d.eglise), ville = propre(d.ville), nom = propre(d.nom);
  if (!type || !eglise) return res.status(400).json({ ok: false });
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(propre(d.email)) ? propre(d.email) : '';
  const tel = propre(d.tel), intl = numeroInternational(tel);
  const source = propre(d.source), appareil = propre(d.appareil);

  let titre, lignes, priorite, tags;
  if (type === 'inscription') {
    titre = 'Nouvelle Église : ' + eglise;
    lignes = [ville && 'Ville : ' + ville, nom && 'Responsable : ' + nom, email && 'E-mail : ' + email, tel && 'Téléphone : ' + tel];
    priorite = 4; tags = ['tada'];
  } else if (type === 'connexion') {
    titre = eglise + ' a ouvert Wise Écran';
    lignes = [ville && 'Ville : ' + ville, nom && 'Par : ' + nom];
    priorite = 2; tags = ['wave'];
  } else {
    titre = eglise + ' est en direct';
    lignes = [ville && 'Ville : ' + ville, 'Premier verset envoyé aujourd’hui.'];
    priorite = 3; tags = ['church'];
  }
  lignes.push([source, appareil].filter(Boolean).join(' · '));
  const actions = [];
  if (type === 'inscription') {
    if (intl) actions.push({ action: 'view', label: 'WhatsApp', url: 'https://wa.me/' + intl.slice(1), clear: false });
    if (intl) actions.push({ action: 'view', label: 'Appeler', url: 'tel:' + intl, clear: false });
    if (email) actions.push({ action: 'view', label: 'E-mail', url: 'mailto:' + email, clear: false });
  }
  try {
    const r = await fetch('https://ntfy.sh/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic: sujet, title: titre, message: lignes.filter(Boolean).join('\n'), priority: priorite, tags, actions }),
    });
    return res.status(r.ok ? 200 : 502).json({ ok: r.ok });
  } catch (e) {
    return res.status(502).json({ ok: false });
  }
};
