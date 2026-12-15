const Screenshot = require('../models/Screenshot');
const ApiKey = require('../models/ApiKey');
const { formatBytes, formatScreenshotList } = require('../views/screenshotView');

function getBaseUrl(req) {
  const protocol = req.protocol || 'http';
  const host = req.get('host') || 'localhost:5000';
  return `${protocol}://${host}`;
}

class StatsController {
  static async getOverview(req, res) {
    try {
      const stats = Screenshot.getStats(req.user.id);
      const apiKeysCount = ApiKey.countByUserId(req.user.id);

      // Get last 6 recent screenshots
      const recentScreenshots = Screenshot.findByUserId(req.user.id, { limit: 6, offset: 0 });
      const baseUrl = getBaseUrl(req);

      return res.status(200).json({
        success: true,
        data: {
          totalCount: stats.totalCount,
          totalBytes: stats.totalBytes,
          storageBreakdown: stats.storageBreakdown || null,
          storageFormatted: formatBytes(stats.totalBytes),
          todayCount: stats.todayCount,
          weekCount: stats.weekCount,
          activeApiKeys: apiKeysCount,
          recentScreenshots: formatScreenshotList(recentScreenshots, baseUrl)
        }
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve stats: ' + err.message
      });
    }
  }
}

module.exports = StatsController;
