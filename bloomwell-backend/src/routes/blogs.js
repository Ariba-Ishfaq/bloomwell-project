const express = require('express');
const router = express.Router();
const {
    getBlogs, getBlog, getRelatedBlogs, createBlog, updateBlog,
    deleteBlog, uploadBlogImage, toggleLike, addComment,
    deleteComment, getCategories, getMyBlogs
} = require('../controllers/blogController');
const { protect } = require('../middleware/auth');
const upload = require('../middleware/upload');

// Public
router.get('/', getBlogs);
router.get('/categories', getCategories);
router.get('/my-blogs', protect, getMyBlogs);
router.get('/:slug', getBlog);
router.get('/:slug/related', getRelatedBlogs);

// Private – any logged-in user
router.post('/:id/like', protect, toggleLike);
router.post('/:id/comments', protect, addComment);
router.delete('/:id/comments/:commentId', protect, deleteComment);

// Blog CRUD – any logged-in user
router.post('/', protect, createBlog);
router.put('/:id', protect, updateBlog);
router.delete('/:id', protect, deleteBlog);

// Image upload
router.post('/:id/image', protect, upload.single('image'), uploadBlogImage);

module.exports = router;