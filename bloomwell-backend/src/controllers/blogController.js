const Blog = require('../models/Blog');
const asyncHandler = require('../middleware/asyncHandler');
const ErrorResponse = require('../utils/ErrorResponse');
const path = require('path');
const fs = require('fs');

// Inappropriate words list — auto-hides comments containing these
const BAD_WORDS = [
    'stupid', 'idiot', 'hate', 'ugly', 'dumb', 'kill', 'die',
    'shut up', 'loser', 'worthless', 'trash', 'fool', 'moron',
    'useless', 'pathetic', 'disgusting', 'horrible', 'terrible',
];

// @desc    Get all published blogs
// @route   GET /api/blogs
// @access  Public
exports.getBlogs = asyncHandler(async (req, res, next) => {
    const {
        page = 1,
        limit = 9,
        category,
        search,
        tag,
        featured,
        sort = '-publishedAt',
    } = req.query;

    const query = { status: 'published' };
    if (category) query.category = category;
    if (featured === 'true') query.isFeatured = true;
    if (tag) query.tags = { $in: [tag] };
    if (search) query.$text = { $search: search };

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [blogs, total] = await Promise.all([
        Blog.find(query)
            .populate('author', 'name avatar role')
            .select('-content -likedBy')
            .sort(sort)
            .skip(skip)
            .limit(parseInt(limit)),
        Blog.countDocuments(query),
    ]);

    res.status(200).json({
        success: true,
        count: blogs.length,
        total,
        totalPages: Math.ceil(total / parseInt(limit)),
        currentPage: parseInt(page),
        data: blogs,
    });
});

// @desc    Get single blog by slug
// @route   GET /api/blogs/:slug
// @access  Public
exports.getBlog = asyncHandler(async (req, res, next) => {
    const blog = await Blog.findOne({
        slug: req.params.slug,
        status: 'published',
    })
        .populate('author', 'name avatar role')
        .populate('comments.user', 'name avatar');

    if (!blog) {
        return next(new ErrorResponse('Blog not found', 404));
    }

    // Only return approved comments to public
    blog.comments = blog.comments.filter(c => c.isApproved !== false);

    // Increment views
    Blog.findByIdAndUpdate(blog._id, { $inc: { views: 1 } }).exec();

    res.status(200).json({ success: true, data: blog });
});

// @desc    Get related blogs
// @route   GET /api/blogs/:slug/related
// @access  Public
exports.getRelatedBlogs = asyncHandler(async (req, res, next) => {
    const blog = await Blog.findOne({ slug: req.params.slug });
    if (!blog) return next(new ErrorResponse('Blog not found', 404));

    const related = await Blog.find({
        category: blog.category,
        status: 'published',
        _id: { $ne: blog._id },
    })
        .select('title slug excerpt coverImage category readTime publishedAt')
        .populate('author', 'name avatar')
        .limit(3)
        .sort('-publishedAt');

    res.status(200).json({ success: true, data: related });
});

// @desc    Create blog post
// @route   POST /api/blogs
// @access  Private (any logged-in user)
exports.createBlog = asyncHandler(async (req, res, next) => {
    req.body.author = req.user._id;
    const blog = await Blog.create(req.body);
    res.status(201).json({ success: true, data: blog });
});

// @desc    Update blog post
// @route   PUT /api/blogs/:id
// @access  Private (author or admin)
exports.updateBlog = asyncHandler(async (req, res, next) => {
    let blog = await Blog.findById(req.params.id);
    if (!blog) return next(new ErrorResponse('Blog not found', 404));

    if (blog.author.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
        return next(new ErrorResponse('Not authorised to update this blog', 403));
    }

    blog = await Blog.findByIdAndUpdate(req.params.id, req.body, {
        new: true,
        runValidators: true,
    });

    res.status(200).json({ success: true, data: blog });
});

// @desc    Delete blog post
// @route   DELETE /api/blogs/:id
// @access  Private (author or admin)
exports.deleteBlog = asyncHandler(async (req, res, next) => {
    const blog = await Blog.findById(req.params.id);
    if (!blog) return next(new ErrorResponse('Blog not found', 404));

    if (blog.author.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
        return next(new ErrorResponse('Not authorised to delete this blog', 403));
    }

    // Delete cover image file if exists
    if (blog.coverImage) {
        const imagePath = path.join(__dirname, '../../uploads/blog-images', path.basename(blog.coverImage));
        if (fs.existsSync(imagePath)) fs.unlinkSync(imagePath);
    }

    await blog.deleteOne();
    res.status(200).json({ success: true, message: 'Blog deleted successfully' });
});

// @desc    Upload blog cover image
// @route   POST /api/blogs/:id/image
// @access  Private
exports.uploadBlogImage = asyncHandler(async (req, res, next) => {
    const blog = await Blog.findById(req.params.id);
    if (!blog) return next(new ErrorResponse('Blog not found', 404));

    if (blog.author.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
        return next(new ErrorResponse('Not authorised', 403));
    }

    if (!req.file) {
        return next(new ErrorResponse('Please upload an image file', 400));
    }

    // Delete old image if exists
    if (blog.coverImage) {
        const oldPath = path.join(__dirname, '../../uploads/blog-images', path.basename(blog.coverImage));
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    }

    const imageUrl = `/uploads/blog-images/${req.file.filename}`;
    blog.coverImage = imageUrl;
    await blog.save({ validateBeforeSave: false });

    res.status(200).json({ success: true, data: { coverImage: imageUrl } });
});

// @desc    Like / unlike a blog
// @route   POST /api/blogs/:id/like
// @access  Private
exports.toggleLike = asyncHandler(async (req, res, next) => {
    const blog = await Blog.findById(req.params.id);
    if (!blog) return next(new ErrorResponse('Blog not found', 404));

    const alreadyLiked = blog.likedBy.includes(req.user._id);

    if (alreadyLiked) {
        blog.likedBy.pull(req.user._id);
        blog.likes = Math.max(0, blog.likes - 1);
    } else {
        blog.likedBy.push(req.user._id);
        blog.likes += 1;
    }

    await blog.save({ validateBeforeSave: false });

    res.status(200).json({
        success: true,
        data: { liked: !alreadyLiked, likes: blog.likes },
    });
});

// @desc    Add comment to blog (with auto-moderation)
// @route   POST /api/blogs/:id/comments
// @access  Private
exports.addComment = asyncHandler(async (req, res, next) => {
    const { content } = req.body;

    if (!content || !content.trim()) {
        return next(new ErrorResponse('Comment content is required', 400));
    }

    const blog = await Blog.findById(req.params.id);
    if (!blog) return next(new ErrorResponse('Blog not found', 404));

    // Auto-moderation — check for inappropriate words
    const lowerContent = content.toLowerCase();
    const isInappropriate = BAD_WORDS.some(word => lowerContent.includes(word));

    blog.comments.push({
        user: req.user._id,
        name: req.user.name,
        avatar: req.user.avatar,
        content: content.trim(),
        isApproved: !isInappropriate, // false = hidden from public
    });

    await blog.save({ validateBeforeSave: false });

    const newComment = blog.comments[blog.comments.length - 1];

    res.status(201).json({
        success: true,
        data: newComment,
        flagged: isInappropriate,
        message: isInappropriate
            ? 'Your comment has been submitted for review before being displayed.'
            : 'Comment posted successfully!',
    });
});

// @desc    Delete a comment
// @route   DELETE /api/blogs/:id/comments/:commentId
// @access  Private
exports.deleteComment = asyncHandler(async (req, res, next) => {
    const blog = await Blog.findById(req.params.id);
    if (!blog) return next(new ErrorResponse('Blog not found', 404));

    const comment = blog.comments.id(req.params.commentId);
    if (!comment) return next(new ErrorResponse('Comment not found', 404));

    if (comment.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
        return next(new ErrorResponse('Not authorised to delete this comment', 403));
    }

    comment.deleteOne();
    await blog.save({ validateBeforeSave: false });

    res.status(200).json({ success: true, message: 'Comment deleted' });
});

// @desc    Get blog categories with counts
// @route   GET /api/blogs/categories
// @access  Public
exports.getCategories = asyncHandler(async (req, res, next) => {
    const categories = await Blog.aggregate([
        { $match: { status: 'published' } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
    ]);

    res.status(200).json({ success: true, data: categories });
});

// @desc    Get my blogs (all statuses)
// @route   GET /api/blogs/my-blogs
// @access  Private
exports.getMyBlogs = asyncHandler(async (req, res, next) => {
    const blogs = await Blog.find({ author: req.user._id })
        .select('title slug status category views likes readTime createdAt publishedAt')
        .sort('-createdAt');

    res.status(200).json({ success: true, count: blogs.length, data: blogs });
});