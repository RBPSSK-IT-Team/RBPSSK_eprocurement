const buckets = new Map();

const cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of buckets.entries()) {
        if (entry.resetAt <= now) {
            buckets.delete(key);
        }
    }
}, 5 * 60 * 1000);

if (cleanupInterval.unref) {
    cleanupInterval.unref();
}

const createRateLimiter = ({
    name = 'default',
    windowMs = 15 * 60 * 1000,
    max = 20,
    keyGenerator = (req) => req.ip || req.connection?.remoteAddress || 'unknown',
    message = 'Too many requests. Please try again later.'
} = {}) => {
    return (req, res, next) => {
        if (process.env.DISABLE_RATE_LIMIT === 'true') {
            return next();
        }

        const now = Date.now();
        const rawKey = String(keyGenerator(req) || 'unknown');
        const bucketKey = `${name}:${rawKey}`;

        let entry = buckets.get(bucketKey);
        if (!entry || entry.resetAt <= now) {
            entry = { count: 0, resetAt: now + windowMs };
            buckets.set(bucketKey, entry);
        }

        entry.count += 1;

        const remaining = Math.max(0, max - entry.count);
        const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

        res.setHeader('X-RateLimit-Limit', String(max));
        res.setHeader('X-RateLimit-Remaining', String(remaining));
        res.setHeader('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));

        if (entry.count > max) {
            res.setHeader('Retry-After', String(retryAfterSec));
            return res.status(429).json({
                success: false,
                code: 'RATE_LIMIT_EXCEEDED',
                message
            });
        }

        return next();
    };
};

const resetRateLimiters = () => {
    buckets.clear();
};

module.exports = {
    createRateLimiter,
    resetRateLimiters
};
