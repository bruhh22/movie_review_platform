const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const config = require('../config/config');

/**
 * Ensure upload directories exist
 */
const ensureDirectoryExists = (dirPath) => {
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
    }
};

/**
 * Generate unique filename
 */
const generateFileName = (originalName) => {
    const timestamp = Date.now();
    const randomString = crypto.randomBytes(8).toString('hex');
    const extension = path.extname(originalName).toLowerCase();
    return `${timestamp}-${randomString}${extension}`;
};

/**
 * Storage configuration for profile pictures
 */
const profilePictureStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadPath = config.upload.profilePicturePath;
        ensureDirectoryExists(uploadPath);
        cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
        const fileName = generateFileName(file.originalname);
        cb(null, fileName);
    }
});

/**
 * Storage configuration for movie posters
 */
const moviePosterStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadPath = config.upload.moviePosterPath;
        ensureDirectoryExists(uploadPath);
        cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
        const fileName = generateFileName(file.originalname);
        cb(null, fileName);
    }
});

/**
 * General storage configuration
 */
const generalStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadPath = config.upload.uploadPath;
        ensureDirectoryExists(uploadPath);
        cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
        const fileName = generateFileName(file.originalname);
        cb(null, fileName);
    }
});

/**
 * Memory storage for temporary processing
 */
const memoryStorage = multer.memoryStorage();

/**
 * File filter for images
 */
const imageFileFilter = (req, file, cb) => {
    const allowedTypes = config.upload.allowedImageTypes;

    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error(`Invalid file type. Allowed types: ${allowedTypes.join(', ')}`), false);
    }
};

/**
 * File filter for documents
 */
const documentFileFilter = (req, file, cb) => {
    const allowedTypes = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'text/plain'
    ];

    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error(`Invalid document type. Allowed types: ${allowedTypes.join(', ')}`), false);
    }
};

/**
 * Generic file size and type validator
 */
const createFileFilter = (allowedTypes, allowedExtensions = []) => {
    return (req, file, cb) => {
        const isValidType = allowedTypes.includes(file.mimetype);
        const extension = path.extname(file.originalname).toLowerCase();
        const isValidExtension = allowedExtensions.length === 0 || allowedExtensions.includes(extension);

        if (isValidType && isValidExtension) {
            cb(null, true);
        } else {
            cb(new Error(`Invalid file. Allowed types: ${allowedTypes.join(', ')}, extensions: ${allowedExtensions.join(', ')}`), false);
        }
    };
};

/**
 * Profile picture upload middleware
 */
const uploadProfilePicture = multer({
    storage: profilePictureStorage,
    fileFilter: imageFileFilter,
    limits: {
        fileSize: config.upload.maxFileSize, // 5MB default
        files: 1
    }
});

/**
 * Movie poster upload middleware
 */
const uploadMoviePoster = multer({
    storage: moviePosterStorage,
    fileFilter: imageFileFilter,
    limits: {
        fileSize: config.upload.maxFileSize,
        files: 1
    }
});

/**
 * Multiple images upload middleware
 */
const uploadMultipleImages = multer({
    storage: generalStorage,
    fileFilter: imageFileFilter,
    limits: {
        fileSize: config.upload.maxFileSize,
        files: 10 // Maximum 10 files
    }
});

/**
 * Single image upload middleware (memory storage)
 */
const uploadSingleImageMemory = multer({
    storage: memoryStorage,
    fileFilter: imageFileFilter,
    limits: {
        fileSize: config.upload.maxFileSize,
        files: 1
    }
});

/**
 * Document upload middleware
 */
const uploadDocument = multer({
    storage: generalStorage,
    fileFilter: documentFileFilter,
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB for documents
        files: 1
    }
});

/**
 * File upload error handler
 */
const handleUploadError = (error, req, res, next) => {
    if (error instanceof multer.MulterError) {
        let message = 'File upload error';
        let code = 'UPLOAD_ERROR';

        switch (error.code) {
            case 'LIMIT_FILE_SIZE':
                message = 'File too large';
                code = 'FILE_TOO_LARGE';
                break;
            case 'LIMIT_FILE_COUNT':
                message = 'Too many files';
                code = 'TOO_MANY_FILES';
                break;
            case 'LIMIT_UNEXPECTED_FILE':
                message = 'Unexpected file field';
                code = 'UNEXPECTED_FILE';
                break;
            case 'LIMIT_PART_COUNT':
                message = 'Too many parts';
                code = 'TOO_MANY_PARTS';
                break;
            case 'LIMIT_FIELD_KEY':
                message = 'Field name too long';
                code = 'FIELD_NAME_TOO_LONG';
                break;
            case 'LIMIT_FIELD_VALUE':
                message = 'Field value too long';
                code = 'FIELD_VALUE_TOO_LONG';
                break;
            case 'LIMIT_FIELD_COUNT':
                message = 'Too many fields';
                code = 'TOO_MANY_FIELDS';
                break;
        }

        return res.status(400).json({
            success: false,
            message,
            code,
            maxFileSize: config.upload.maxFileSize,
            allowedTypes: config.upload.allowedImageTypes
        });
    }

    if (error.message.includes('Invalid file type') || error.message.includes('Invalid file')) {
        return res.status(400).json({
            success: false,
            message: error.message,
            code: 'INVALID_FILE_TYPE',
            allowedTypes: config.upload.allowedImageTypes
        });
    }

    next(error);
};

/**
 * File validation middleware
 */
const validateFile = (req, res, next) => {
    if (!req.file && !req.files) {
        return next(); // No file uploaded, continue
    }

    const files = req.files || [req.file];

    for (const file of files) {
        // Additional file validation
        if (file.size === 0) {
            return res.status(400).json({
                success: false,
                message: 'Empty file not allowed',
                code: 'EMPTY_FILE'
            });
        }

        // Check file extension matches MIME type
        const extension = path.extname(file.originalname).toLowerCase();
        const expectedExtensions = {
            'image/jpeg': ['.jpg', '.jpeg'],
            'image/png': ['.png'],
            'image/gif': ['.gif'],
            'image/webp': ['.webp'],
            'application/pdf': ['.pdf']
        };

        const expected = expectedExtensions[file.mimetype];
        if (expected && !expected.includes(extension)) {
            return res.status(400).json({
                success: false,
                message: `File extension ${extension} does not match MIME type ${file.mimetype}`,
                code: 'EXTENSION_MISMATCH'
            });
        }
    }

    next();
};

/**
 * Clean up uploaded files on error
 */
const cleanupFiles = (req, res, next) => {
    const originalSend = res.send;

    res.send = function (data) {
        // If there was an error (status >= 400) and files were uploaded, clean them up
        if (res.statusCode >= 400 && (req.file || req.files)) {
            const files = req.files || [req.file];

            files.forEach(file => {
                if (file.path) {
                    fs.unlink(file.path, (err) => {
                        if (err) console.error('Error deleting file:', err);
                    });
                }
            });
        }

        originalSend.call(this, data);
    };

    next();
};

/**
 * Generate file URL for response
 */
const generateFileUrl = (req, res, next) => {
    if (req.file) {
        const baseUrl = `${req.protocol}://${req.get('host')}`;
        req.file.url = `${baseUrl}/uploads/${path.basename(req.file.path)}`;
    }

    if (req.files && Array.isArray(req.files)) {
        const baseUrl = `${req.protocol}://${req.get('host')}`;
        req.files.forEach(file => {
            file.url = `${baseUrl}/uploads/${path.basename(file.path)}`;
        });
    }

    next();
};

/**
 * Image processing middleware (placeholder for image optimization)
 */
const processImage = async (req, res, next) => {
    if (!req.file || !req.file.mimetype.startsWith('image/')) {
        return next();
    }

    try {
        // Here you could add image processing logic:
        // - Resize images
        // - Compress images
        // - Generate thumbnails
        // - Add watermarks
        // Example with sharp:
        // const sharp = require('sharp');
        // await sharp(req.file.path).resize(800, 600).jpeg({ quality: 85 }).toFile(outputPath);

        next();
    } catch (error) {
        console.error('Image processing error:', error);
        next(error);
    }
};

/**
 * File metadata extractor
 */
const extractMetadata = (req, res, next) => {
    if (req.file) {
        req.file.metadata = {
            uploadedAt: new Date(),
            uploadedBy: req.user?.id,
            originalSize: req.file.size,
            mimetype: req.file.mimetype,
            encoding: req.file.encoding
        };
    }

    if (req.files && Array.isArray(req.files)) {
        req.files.forEach(file => {
            file.metadata = {
                uploadedAt: new Date(),
                uploadedBy: req.user?.id,
                originalSize: file.size,
                mimetype: file.mimetype,
                encoding: file.encoding
            };
        });
    }

    next();
};

module.exports = {
    // Upload middleware instances
    uploadProfilePicture,
    uploadMoviePoster,
    uploadMultipleImages,
    uploadSingleImageMemory,
    uploadDocument,

    // Utility middleware
    handleUploadError,
    validateFile,
    cleanupFiles,
    generateFileUrl,
    processImage,
    extractMetadata,

    // File filters
    imageFileFilter,
    documentFileFilter,
    createFileFilter,

    // Storage configurations
    profilePictureStorage,
    moviePosterStorage,
    generalStorage,
    memoryStorage
};