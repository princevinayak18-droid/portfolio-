// Project 10: Secure Cloud File Vault API
// Features: Upload (base64), Presigned-like secure token, 10-min expiry, Delete

let files = []; // In-memory for demo - in real prod use S3/Supabase

function generateToken() {
  return Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  // GET /api/vault -> List files (without content)
  if (req.method === 'GET' && !req.query.token) {
    const list = files.map(f => ({
      id: f.id,
      name: f.name,
      size: f.size,
      type: f.type,
      uploadedAt: f.uploadedAt,
      expiresAt: f.expiresAt,
      expired: Date.now() > f.expiresAt
    }));
    return res.json({ count: files.length, files: list });
  }

  // GET /api/vault?token=xxx -> Secure Download (Presigned URL concept)
  if (req.method === 'GET' && req.query.token) {
    const file = files.find(f => f.token === req.query.token);
    if (!file) return res.status(404).json({ error: 'Invalid or expired link' });
    if (Date.now() > file.expiresAt) return res.status(410).json({ error: 'Link expired - 10 min over' });
    return res.json({ name: file.name, type: file.type, content: file.content, size: file.size });
  }

  // POST /api/vault -> Upload
  if (req.method === 'POST') {
    let body = req.body;
    if (typeof body === 'string') body = JSON.parse(body);
    const { name, type, size, content } = body;
    if (!name || !content) return res.status(400).json({ error: 'Name and content required' });

    const token = generateToken();
    const id = Date.now();
    const newFile = {
      id,
      name,
      type: type || 'application/octet-stream',
      size: size || 0,
      content,
      token,
      uploadedAt: new Date().toISOString(),
      expiresAt: Date.now() + 10 * 60 * 1000 // 10 mins expiry
    };
    files.push(newFile);
    return res.json({ success: true, id, token, secureLink: `/api/vault?token=${token}`, expiresIn: '10 mins' });
  }

  // DELETE /api/vault?id=xxx
  if (req.method === 'DELETE') {
    const id = Number(req.query.id);
    files = files.filter(f => f.id !== id);
    return res.json({ success: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
