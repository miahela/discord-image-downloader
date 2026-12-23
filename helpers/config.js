/*jshint esversion: 11 */

const path = require('node:path');

const config = {
    DEFAULT_READ_MESSAGES_LIMIT: 100,
    DEFAULT_IMAGES_LIMIT: 40,
    MIDJOURNEY_ID: '936929561302675456',
    MIDJOURNEY_ONLY: true,
    UPSCALED_ONLY: true,
    ...require('../config.json'),
};

// Relative download folders are resolved from the project root.
if (config.DOWNLOAD_LOCATION) {
    config.DOWNLOAD_LOCATION = path.resolve(__dirname, '..', config.DOWNLOAD_LOCATION);
}

module.exports = config;
