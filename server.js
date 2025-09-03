const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const AdmZip = require('adm-zip');
const csv = require('csv-parser');

const app = express();
const PORT = process.env.PORT || 3000;

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, './uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});

const upload = multer({ 
    storage: storage,
    fileFilter: (req, file, cb) => {
        if (path.extname(file.originalname).toLowerCase() === '.zip') {
            cb(null, true);
        } else {
            cb(new Error('Only ZIP files are allowed!'), false);
        }
    },
    limits: {
        fileSize: 100 * 1024 * 1024 // 100MB limit
    }
});

// Create necessary directories
const createDirectories = () => {
    const dirs = ['./uploads', './extracted'];
    dirs.forEach(dir => {
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    });
};

// Serve static files
app.use(express.static('.'));

// Serve extracted files
app.use('/extracted', express.static('./extracted'));

// Extract ZIP file endpoint
app.post('/extract', upload.single('zipFile'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ 
                success: false, 
                error: 'No file uploaded' 
            });
        }

        const zipFilePath = req.file.path;
        const originalName = req.file.originalname;
        
        // Get folder name (remove .zip extension)
        const folderName = path.basename(originalName, '.zip');
        const extractPath = path.join('./extracted', folderName);

        // Create extraction directory
        if (!fs.existsSync(extractPath)) {
            fs.mkdirSync(extractPath, { recursive: true });
        }

        // Extract ZIP file
        const zip = new AdmZip(zipFilePath);
        const zipEntries = zip.getEntries();
        
        // Get list of files that will be extracted
        const extractedFiles = [];
        
        zipEntries.forEach(entry => {
            if (!entry.isDirectory) {
                extractedFiles.push(entry.entryName);
            }
        });

        // Extract all files
        zip.extractAllTo(extractPath, true);

        // Clean up uploaded ZIP file
        fs.unlinkSync(zipFilePath);

        // Get actual extracted files from directory
        const getFilesRecursively = (dir, fileList = []) => {
            const files = fs.readdirSync(dir);
            files.forEach(file => {
                const filePath = path.join(dir, file);
                const stat = fs.statSync(filePath);
                if (stat.isDirectory()) {
                    getFilesRecursively(filePath, fileList);
                } else {
                    // Get relative path from extraction directory
                    const relativePath = path.relative(extractPath, filePath);
                    fileList.push(relativePath);
                }
            });
            return fileList;
        };

        const actualFiles = getFilesRecursively(extractPath);

        res.json({
            success: true,
            folderName: folderName,
            files: actualFiles,
            extractPath: extractPath,
            message: `Successfully extracted ${actualFiles.length} files to ${folderName}/`
        });

    } catch (error) {
        console.error('Extraction error:', error);
        
        // Clean up uploaded file if it exists
        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }

        res.status(500).json({
            success: false,
            error: error.message || 'Failed to extract ZIP file'
        });
    }
});

// Get list of extracted folders
app.get('/folders', (req, res) => {
    try {
        const extractedDir = './extracted';
        if (!fs.existsSync(extractedDir)) {
            return res.json({ folders: [] });
        }

        const folders = fs.readdirSync(extractedDir)
            .filter(item => {
                const itemPath = path.join(extractedDir, item);
                return fs.statSync(itemPath).isDirectory();
            })
            .map(folder => {
                const folderPath = path.join(extractedDir, folder);
                const stats = fs.statSync(folderPath);
                return {
                    name: folder,
                    created: stats.birthtime,
                    modified: stats.mtime
                };
            });

        res.json({ folders });
    } catch (error) {
        console.error('Error getting folders:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Failed to get folder list' 
        });
    }
});

// Get files in a specific folder
app.get('/folder/:name', (req, res) => {
    try {
        const folderName = req.params.name;
        const folderPath = path.join('./extracted', folderName);

        if (!fs.existsSync(folderPath)) {
            return res.status(404).json({
                success: false,
                error: 'Folder not found'
            });
        }

        const getFilesRecursively = (dir, fileList = []) => {
            const files = fs.readdirSync(dir);
            files.forEach(file => {
                const filePath = path.join(dir, file);
                const stat = fs.statSync(filePath);
                if (stat.isDirectory()) {
                    getFilesRecursively(filePath, fileList);
                } else {
                    const relativePath = path.relative(folderPath, filePath);
                    fileList.push({
                        name: relativePath,
                        size: stat.size,
                        modified: stat.mtime
                    });
                }
            });
            return fileList;
        };

        const files = getFilesRecursively(folderPath);

        res.json({
            success: true,
            folderName: folderName,
            files: files
        });

    } catch (error) {
        console.error('Error getting folder contents:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get folder contents'
        });
    }
});

// GTFS Data API endpoints
app.get('/api/routes', (req, res) => {
    try {
        const routesFile = path.join('./extracted/PID_GTFS/routes.txt');
        if (!fs.existsSync(routesFile)) {
            return res.json([]);
        }

        const routes = [];
        fs.createReadStream(routesFile)
            .pipe(csv())
            .on('data', (data) => routes.push(data))
            .on('end', () => {
                res.json(routes);
            })
            .on('error', (error) => {
                console.error('Error reading routes:', error);
                res.json([]);
            });
    } catch (error) {
        console.error('Error loading routes:', error);
        res.json([]);
    }
});

app.get('/api/stops', (req, res) => {
    try {
        const stopsFile = path.join('./extracted/PID_GTFS/stops.txt');
        if (!fs.existsSync(stopsFile)) {
            return res.json([]);
        }

        const stops = [];
        fs.createReadStream(stopsFile)
            .pipe(csv())
            .on('data', (data) => stops.push(data))
            .on('end', () => {
                res.json(stops);
            })
            .on('error', (error) => {
                console.error('Error reading stops:', error);
                res.json([]);
            });
    } catch (error) {
        console.error('Error loading stops:', error);
        res.json([]);
    }
});

app.get('/api/shapes', (req, res) => {
    try {
        const shapesFile = path.join('./extracted/PID_GTFS/shapes.txt');
        if (!fs.existsSync(shapesFile)) {
            return res.json([]);
        }

        const shapes = [];
        fs.createReadStream(shapesFile)
            .pipe(csv())
            .on('data', (data) => shapes.push(data))
            .on('end', () => {
                res.json(shapes);
            })
            .on('error', (error) => {
                console.error('Error reading shapes:', error);
                res.json([]);
            });
    } catch (error) {
        console.error('Error loading shapes:', error);
        res.json([]);
    }
});

app.get('/api/trips', (req, res) => {
    try {
        const tripsFile = path.join('./extracted/PID_GTFS/trips.txt');
        if (!fs.existsSync(tripsFile)) {
            return res.json([]);
        }

        const trips = [];
        fs.createReadStream(tripsFile)
            .pipe(csv())
            .on('data', (data) => trips.push(data))
            .on('end', () => {
                res.json(trips);
            })
            .on('error', (error) => {
                console.error('Error reading trips:', error);
                res.json([]);
            });
    } catch (error) {
        console.error('Error loading trips:', error);
        res.json([]);
    }
});

// Map viewer route
app.get('/map', (req, res) => {
    res.sendFile(path.join(__dirname, 'map-viewer.html'));
});

// Error handling middleware
app.use((error, req, res, next) => {
    if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                success: false,
                error: 'File too large. Maximum size is 100MB.'
            });
        }
    }
    
    res.status(500).json({
        success: false,
        error: error.message || 'Internal server error'
    });
});

// Initialize directories and start server
createDirectories();

app.listen(PORT, () => {
    console.log(`🚀 File Extractor Server running on http://localhost:${PORT}`);
    console.log(`📁 Upload directory: ${path.resolve('./uploads')}`);
    console.log(`📂 Extraction directory: ${path.resolve('./extracted')}`);
    console.log('');
    console.log('Ready to extract ZIP files! 🗂️');
});

module.exports = app;