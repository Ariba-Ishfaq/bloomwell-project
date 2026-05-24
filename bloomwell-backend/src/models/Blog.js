const mongoose = require('mongoose');
const slugify = require('slugify');

const CommentSchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        name: { type: String, required: true },
        avatar: String,
        content: { type: String, required: true, maxlength: [1000, 'Comment too long'] },
        likes: { type: Number, default: 0 },
        isApproved: { type: Boolean, default: true },
    },
    { timestamps: true }
);

const BlogSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true, maxlength: [200, 'Title cannot exceed 200 characters'] },
        slug: { type: String, unique: true },
        excerpt: { type: String, required: true, maxlength: [350, 'Excerpt cannot exceed 350 characters'] },
        content: { type: String, required: true },
        coverImage: { type: String, default: null },
        author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        category: { type: String, required: true, enum: ['PCOS Basics', 'Diet & Nutrition', 'Exercise & Fitness', 'Mental Health', 'Hormonal Health', 'Seed Cycling', 'Success Stories', 'Medical Research', 'Lifestyle', 'Recipes'] },
        tags: [String],
        readTime: { type: Number, default: 5 },
        status: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft' },
        publishedAt: Date,
        views: { type: Number, default: 0 },
        likes: { type: Number, default: 0 },
        likedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
        comments: [CommentSchema],
        isFeatured: { type: Boolean, default: false },
    },
    { timestamps: true }
);

BlogSchema.pre('save', function (next) {
    if (this.isModified('title')) {
        this.slug = slugify(this.title, { lower: true, strict: true }) + '-' + Date.now();
    }
    if (this.status === 'published' && !this.publishedAt) {
        this.publishedAt = Date.now();
    }
    if (this.isModified('content')) {
        const wordCount = this.content.split(/\s+/).length;
        this.readTime = Math.max(1, Math.ceil(wordCount / 200));
    }
    next();
});

BlogSchema.index({ title: 'text', content: 'text', tags: 'text' });

module.exports = mongoose.model('Blog', BlogSchema);