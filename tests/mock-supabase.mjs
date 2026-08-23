import { createServer } from 'http';

const port = 54321;

const server = createServer((req, res) => {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  let body = '';
  req.on('data', chunk => {
    body += chunk.toString();
  });

  req.on('end', () => {
    res.setHeader('Content-Type', 'application/json');

    const url = new URL(req.url, `http://localhost:${port}`);

    // Mock Login
    if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
      const data = JSON.parse(body);
      const role = data.email.startsWith('admin') ? 'admin' : data.email.startsWith('newuser') ? null : 'picker';
      
      res.writeHead(200);
      res.end(JSON.stringify({
        access_token: `mock-access-token-${role}`,
        token_type: 'bearer',
        expires_in: 3600,
        refresh_token: `mock-refresh-token-${role}`,
        user: {
          id: 'mock-user-id',
          aud: 'authenticated',
          role: 'authenticated',
          email: data.email,
          app_metadata: { provider: 'email', providers: ['email'], role },
          user_metadata: { role },
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }
      }));
      return;
    }

    // Mock Refresh Token
    if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'refresh_token') {
      const data = JSON.parse(body);
      if (data.refresh_token === 'invalid-refresh-token') {
        res.writeHead(400);
        res.end(JSON.stringify({ error: 'invalid_grant', error_description: 'Invalid Refresh Token' }));
        return;
      }
      
      const role = data.refresh_token.includes('admin') ? 'admin' : 'picker';
      res.writeHead(200);
      res.end(JSON.stringify({
        access_token: `mock-new-access-token-${role}`,
        token_type: 'bearer',
        expires_in: 3600,
        refresh_token: `mock-new-refresh-token-${role}`,
        user: {
          id: 'mock-user-id',
          aud: 'authenticated',
          role: 'authenticated',
          email: 'test@example.com',
          app_metadata: { provider: 'email', providers: ['email'], role },
          user_metadata: { role },
        }
      }));
      return;
    }

    if (url.pathname === '/rest/v1/profiles') {
      const authHeader = req.headers.authorization || '';
      const role = authHeader.includes('admin') ? 'admin' : authHeader.includes('null') ? null : 'picker';
      
      res.writeHead(200, { 'Content-Type': 'application/json' });
      const isSingle = req.headers.accept === 'application/vnd.pgrst.object+json';
      const body = {
        id: 'mock-user-id',
        full_name: 'Mock User',
        phone: '1234567890',
        role: role,
        is_active: true
      };
      res.end(JSON.stringify(isSingle ? body : [body]));
      return;
    }

    // Mock Get User
    if (url.pathname === '/auth/v1/user') {
      const authHeader = req.headers.authorization || '';
      
      if (authHeader.includes('expired')) {
        res.writeHead(401);
        res.end(JSON.stringify({ code: 401, msg: 'Token expired' }));
        return;
      }
      
      const role = authHeader.includes('admin') ? 'admin' : authHeader.includes('null') ? null : 'picker';
      res.writeHead(200);
      res.end(JSON.stringify({
        id: 'mock-user-id',
        aud: 'authenticated',
        role: 'authenticated',
        email: 'test@example.com',
        app_metadata: { provider: 'email', providers: ['email'], role },
        user_metadata: { role },
      }));
      return;
    }

    res.writeHead(404);
    res.end(JSON.stringify({ error: 'Not found' }));
  });
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Mock Supabase server running on http://127.0.0.1:${port}`);
});
