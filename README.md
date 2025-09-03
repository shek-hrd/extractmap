# File Extractor Web Application

A simple web application that allows users to upload ZIP files and automatically extract them into organized subfolders.

## Features

- 🗂️ **Drag & Drop Interface**: Easy file upload with drag and drop support
- 📁 **Automatic Extraction**: ZIP files are extracted to folders named after the file (without .zip extension)
- 📊 **Progress Tracking**: Visual progress indicator during upload and extraction
- 📋 **File Listing**: View all extracted files after successful extraction
- 🔒 **File Validation**: Only ZIP files are accepted
- 📏 **Size Limits**: Maximum file size of 100MB
- 🎨 **Modern UI**: Clean, responsive design with smooth animations

## Installation

1. **Navigate to the jizdnirady directory**:
   ```bash
   cd jizdnirady
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

## Usage

1. **Start the server**:
   ```bash
   npm start
   ```
   
   Or for development with auto-restart:
   ```bash
   npm run dev
   ```

2. **Open your browser** and go to:
   ```
   http://localhost:3000
   ```

3. **Upload ZIP files**:
   - Drag and drop a ZIP file onto the upload area, or
   - Click the upload area to browse and select a file
   - Click "Extract Files" to process the upload

## How It Works

1. **File Upload**: Users can upload ZIP files through the web interface
2. **Validation**: The system validates that only ZIP files are uploaded
3. **Extraction**: Files are extracted to a subfolder named after the ZIP file (without the .zip extension)
4. **Organization**: All extracted content is organized in the `extracted/` directory
5. **Cleanup**: Temporary uploaded files are automatically cleaned up after extraction

## Directory Structure

```
jizdnirady/
├── index.html          # Main web interface
├── server.js           # Express server with extraction logic
├── package.json        # Node.js dependencies and scripts
├── README.md          # This file
├── uploads/           # Temporary upload directory (auto-created)
└── extracted/         # Extracted files directory (auto-created)
    ├── filename1/     # Extracted from filename1.zip
    ├── filename2/     # Extracted from filename2.zip
    └── ...
```

## API Endpoints

- `GET /` - Serves the main web interface
- `POST /extract` - Handles ZIP file upload and extraction
- `GET /folders` - Returns list of extracted folders
- `GET /folder/:name` - Returns contents of a specific extracted folder

## Technical Details

- **Backend**: Node.js with Express
- **File Upload**: Multer middleware
- **ZIP Extraction**: adm-zip library
- **Frontend**: Vanilla HTML/CSS/JavaScript
- **File Size Limit**: 100MB per file
- **Supported Formats**: ZIP files only

## Error Handling

The application includes comprehensive error handling for:
- Invalid file types
- File size limits
- Extraction failures
- Server errors
- Network issues

## Security Considerations

- File type validation (ZIP only)
- File size limits
- Automatic cleanup of temporary files
- Path traversal protection during extraction

## Browser Compatibility

- Modern browsers with HTML5 support
- Drag and drop functionality
- File API support
- Fetch API support

## Development

To contribute or modify the application:

1. Install development dependencies: `npm install`
2. Use `npm run dev` for development with auto-restart
3. The server runs on port 3000 by default
4. Modify `index.html` for frontend changes
5. Modify `server.js` for backend changes

## Troubleshooting

**Port already in use**: Change the PORT environment variable or modify the PORT constant in server.js

**File upload fails**: Check file size (max 100MB) and ensure it's a valid ZIP file

**Extraction fails**: Verify the ZIP file is not corrupted and contains valid content

**Permission errors**: Ensure the application has write permissions in the directory