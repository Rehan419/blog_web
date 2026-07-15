const express = require('express');
const router = express.Router();
const { authenticateToken, optionalAuth } = require('../middleware/auth');

module.exports = function (db) {
  /**
   * GET /api/posts
   * List all posts with author info (public)
   */
  router.get('/', (req, res) => {
    try {
      const posts = db.prepare(`
        SELECT 
          posts.*, 
          users.name as author_name, 
          users.email as author_email
        FROM posts 
        JOIN users ON posts.user_id = users.id 
        ORDER BY posts.created_at DESC
      `).all();

      res.json({ posts });
    } catch (err) {
      console.error('Get posts error:', err);
      res.status(500).json({ error: 'Server error fetching posts.' });
    }
  });

  /**
   * GET /api/posts/:id
   * Get a single post (public)
   */
  router.get('/:id', (req, res) => {
    try {
      const post = db.prepare(`
        SELECT 
          posts.*, 
          users.name as author_name, 
          users.email as author_email
        FROM posts 
        JOIN users ON posts.user_id = users.id 
        WHERE posts.id = ?
      `).get(req.params.id);

      if (!post) {
        return res.status(404).json({ error: 'Post not found.' });
      }

      res.json({ post });
    } catch (err) {
      console.error('Get post error:', err);
      res.status(500).json({ error: 'Server error fetching post.' });
    }
  });

  /**
   * POST /api/posts
   * Create a new post (protected)
   */
  router.post('/', authenticateToken, (req, res) => {
    try {
      const { title, content, excerpt, cover_image } = req.body;

      // Validation
      if (!title || !content) {
        return res.status(400).json({ error: 'Title and content are required.' });
      }

      // Auto-generate excerpt if not provided
      const postExcerpt = excerpt || content.substring(0, 160) + (content.length > 160 ? '...' : '');

      const result = db.prepare(
        'INSERT INTO posts (title, content, excerpt, cover_image, user_id) VALUES (?, ?, ?, ?, ?)'
      ).run(title, content, postExcerpt, cover_image || null, req.user.id);

      const post = db.prepare(`
        SELECT posts.*, users.name as author_name, users.email as author_email
        FROM posts JOIN users ON posts.user_id = users.id
        WHERE posts.id = ?
      `).get(result.lastInsertRowid);

      res.status(201).json({ message: 'Post created successfully!', post });
    } catch (err) {
      console.error('Create post error:', err);
      res.status(500).json({ error: 'Server error creating post.' });
    }
  });

  /**
   * PUT /api/posts/:id
   * Update a post (protected, owner only)
   */
  router.put('/:id', authenticateToken, (req, res) => {
    try {
      const { title, content, excerpt, cover_image } = req.body;

      // Check post exists and user owns it
      const existingPost = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
      if (!existingPost) {
        return res.status(404).json({ error: 'Post not found.' });
      }
      if (existingPost.user_id !== req.user.id) {
        return res.status(403).json({ error: 'You can only edit your own posts.' });
      }

      // Validation
      if (!title || !content) {
        return res.status(400).json({ error: 'Title and content are required.' });
      }

      const postExcerpt = excerpt || content.substring(0, 160) + (content.length > 160 ? '...' : '');

      db.prepare(
        'UPDATE posts SET title = ?, content = ?, excerpt = ?, cover_image = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
      ).run(title, content, postExcerpt, cover_image || existingPost.cover_image, req.params.id);

      const post = db.prepare(`
        SELECT posts.*, users.name as author_name, users.email as author_email
        FROM posts JOIN users ON posts.user_id = users.id
        WHERE posts.id = ?
      `).get(req.params.id);

      res.json({ message: 'Post updated successfully!', post });
    } catch (err) {
      console.error('Update post error:', err);
      res.status(500).json({ error: 'Server error updating post.' });
    }
  });

  /**
   * DELETE /api/posts/:id
   * Delete a post (protected, owner only)
   */
  router.delete('/:id', authenticateToken, (req, res) => {
    try {
      // Check post exists and user owns it
      const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
      if (!post) {
        return res.status(404).json({ error: 'Post not found.' });
      }
      if (post.user_id !== req.user.id) {
        return res.status(403).json({ error: 'You can only delete your own posts.' });
      }

      db.prepare('DELETE FROM posts WHERE id = ?').run(req.params.id);

      res.json({ message: 'Post deleted successfully!' });
    } catch (err) {
      console.error('Delete post error:', err);
      res.status(500).json({ error: 'Server error deleting post.' });
    }
  });

  return router;
};
