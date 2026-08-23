const { spawn } = require('child_process');
const fs = require('fs');

const envFiles = ['.env', '.env.local', '.env.development', '.env.development.local'];

envFiles.forEach(file => {
  if (fs.existsSync(file)) {
    fs.renameSync(file, `${file}.bak`);
  }
});

// Start Mock Supabase
const mockServer = spawn('node', ['tests/mock-supabase.mjs'], { stdio: 'inherit', shell: true });

// Start Next.js
const nextJs = spawn('npm', ['run', 'dev'], { stdio: 'inherit', shell: true });

function cleanup() {
  envFiles.forEach(file => {
    if (fs.existsSync(`${file}.bak`)) {
      fs.renameSync(`${file}.bak`, file);
    }
  });
  mockServer.kill('SIGINT');
  nextJs.kill('SIGINT');
  process.exit();
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
process.on('exit', cleanup);
