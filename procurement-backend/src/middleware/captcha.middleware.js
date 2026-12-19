const verifyCaptcha = async (req, res, next) => {
    try {
        const enabled = String(process.env.CAPTCHA_ENABLED || 'false').toLowerCase() === 'true';
        if (!enabled) {
            req.captchaVerified = true;
            return next();
        }

        const token = req.body?.captchaToken;
        if (!token || !String(token).trim()) {
            return res.status(400).json({
                success: false,
                code: 'CAPTCHA_REQUIRED',
                message: 'CAPTCHA verification is required'
            });
        }

        const provider = String(process.env.CAPTCHA_PROVIDER || 'turnstile').toLowerCase();
        const secret = process.env.CAPTCHA_SECRET_KEY;

        if (!secret) {
            console.error('[CAPTCHA] CAPTCHA_ENABLED=true but CAPTCHA_SECRET_KEY is not configured');
            return res.status(500).json({
                success: false,
                message: 'CAPTCHA service is not configured'
            });
        }

        const verifyUrl = provider === 'recaptcha'
            ? 'https://www.google.com/recaptcha/api/siteverify'
            : 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

        const form = new URLSearchParams();
        form.append('secret', secret);
        form.append('response', String(token).trim());
        if (req.ip) {
            form.append('remoteip', req.ip);
        }

        const response = await fetch(verifyUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: form.toString()
        });

        const result = await response.json();
        if (!result?.success) {
            return res.status(400).json({
                success: false,
                code: 'CAPTCHA_FAILED',
                message: 'CAPTCHA verification failed. Please try again.'
            });
        }

        req.captchaVerified = true;
        return next();
    } catch (error) {
        console.error('[CAPTCHA] Verification error:', error.message);
        return res.status(502).json({
            success: false,
            message: 'Unable to verify CAPTCHA at this time'
        });
    }
};

module.exports = {
    verifyCaptcha
};
