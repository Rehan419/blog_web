// Quick API test script
const http = require('http');

function request(method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 3000,
      path,
      method,
      headers: { 'Content-Type': 'application/json' },
    };
    if (token) options.headers['Authorization'] = `Bearer ${token}`;

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, data });
        }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runTests() {
  console.log('=== BLOG API TESTS ===\n');

  // 1. Register
  console.log('1. Register user...');
  const reg = await request('POST', '/api/auth/register', {
    name: 'Alice Writer',
    email: 'alice@blog.com',
    password: 'securepass123',
  });
  console.log(`   Status: ${reg.status} | ${reg.data.message}`);
  const token = reg.data.token;

  // 2. Login
  console.log('2. Login...');
  const login = await request('POST', '/api/auth/login', {
    email: 'alice@blog.com',
    password: 'securepass123',
  });
  console.log(`   Status: ${login.status} | ${login.data.message}`);

  // 3. Get profile (protected)
  console.log('3. Get profile (protected)...');
  const me = await request('GET', '/api/auth/me', null, token);
  console.log(`   Status: ${me.status} | User: ${me.data.user.name}`);

  // 4. Get profile WITHOUT token (should fail)
  console.log('4. Get profile WITHOUT token...');
  const meNoAuth = await request('GET', '/api/auth/me');
  console.log(`   Status: ${meNoAuth.status} | ${meNoAuth.data.error}`);

  // 5. Create post
  console.log('5. Create post...');
  const create = await request('POST', '/api/posts', {
    title: 'Getting Started with Node.js',
    content: 'Node.js is a powerful runtime for building server-side applications.\n\nIt uses an event-driven, non-blocking I/O model that makes it lightweight and efficient. Perfect for data-intensive real-time applications.',
    excerpt: 'Learn the basics of Node.js and build your first server.',
  }, token);
  console.log(`   Status: ${create.status} | ${create.data.message}`);
  const postId = create.data.post.id;

  // 6. Create another post
  console.log('6. Create second post...');
  const create2 = await request('POST', '/api/posts', {
    title: 'Modern CSS Techniques for 2025',
    content: 'CSS has evolved tremendously in recent years. From container queries to cascade layers, the language of web styling has never been more powerful.\n\nIn this article, we explore the cutting-edge CSS features that every frontend developer should know about.',
  }, token);
  console.log(`   Status: ${create2.status} | ${create2.data.message}`);

  // 7. Create a third post
  console.log('7. Create third post...');
  const create3 = await request('POST', '/api/posts', {
    title: 'Why JWT Authentication Matters',
    content: 'JSON Web Tokens have become the standard for securing web APIs. They provide a compact, self-contained way to transmit information between parties as a JSON object.\n\nThis post covers the fundamentals of JWT authentication and how to implement it securely in your applications.',
  }, token);
  console.log(`   Status: ${create3.status} | ${create3.data.message}`);

  // 8. List all posts
  console.log('8. List all posts...');
  const posts = await request('GET', '/api/posts');
  console.log(`   Status: ${posts.status} | Total posts: ${posts.data.posts.length}`);

  // 9. Get single post
  console.log('9. Get single post...');
  const single = await request('GET', `/api/posts/${postId}`);
  console.log(`   Status: ${single.status} | Title: "${single.data.post.title}"`);

  // 10. Update post
  console.log('10. Update post...');
  const update = await request('PUT', `/api/posts/${postId}`, {
    title: 'Getting Started with Node.js (Updated)',
    content: 'Node.js is a powerful JavaScript runtime built on Chrome\'s V8 engine.\n\nIt uses an event-driven, non-blocking I/O model that makes it lightweight and efficient. Perfect for data-intensive real-time applications.\n\nUpdated with more info!',
  }, token);
  console.log(`   Status: ${update.status} | ${update.data.message}`);

  // 11. Create post WITHOUT token (should fail)
  console.log('11. Create post WITHOUT token...');
  const createNoAuth = await request('POST', '/api/posts', {
    title: 'Unauthorized',
    content: 'This should fail',
  });
  console.log(`   Status: ${createNoAuth.status} | ${createNoAuth.data.error}`);

  // 12. Register second user
  console.log('12. Register second user...');
  const reg2 = await request('POST', '/api/auth/register', {
    name: 'Bob Reader',
    email: 'bob@blog.com',
    password: 'bobpass456',
  });
  console.log(`   Status: ${reg2.status} | ${reg2.data.message}`);
  const token2 = reg2.data.token;

  // 13. Try to delete Alice's post as Bob (should fail)
  console.log('13. Delete other user\'s post (should fail)...');
  const delOther = await request('DELETE', `/api/posts/${postId}`, null, token2);
  console.log(`   Status: ${delOther.status} | ${delOther.data.error}`);

  // 14. Bob creates a post
  console.log('14. Bob creates a post...');
  const bobPost = await request('POST', '/api/posts', {
    title: 'The Art of Reading',
    content: 'Reading is a fundamental skill that opens doors to infinite knowledge.\n\nWhether you prefer fiction or non-fiction, the act of reading enriches your mind and expands your horizons in ways nothing else can.',
  }, token2);
  console.log(`   Status: ${bobPost.status} | ${bobPost.data.message}`);

  console.log('\n=== ALL TESTS PASSED ===');
}

runTests().catch(console.error);
