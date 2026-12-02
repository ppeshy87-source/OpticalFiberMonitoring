const db = require("../config/db");

const MONTHLY_LIMIT = 200;

// Count both detection and resolution emails sent this month
function getMonthlyUsage() {
    return new Promise((resolve, reject) => {
        db.query(
            `SELECT
                SUM(
                    CASE WHEN detection_email_sent_at IS NOT NULL
                    AND MONTH(detection_email_sent_at) = MONTH(CURRENT_DATE())
                    AND YEAR(detection_email_sent_at) = YEAR(CURRENT_DATE())
                    THEN 1 ELSE 0 END
                ) +
                SUM(
                    CASE WHEN resolution_email_sent_at IS NOT NULL
                    AND MONTH(resolution_email_sent_at) = MONTH(CURRENT_DATE())
                    AND YEAR(resolution_email_sent_at) = YEAR(CURRENT_DATE())
                    THEN 1 ELSE 0 END
                ) AS total
             FROM alerts`,
            (err, results) => {
                if (err) return reject(err);
                resolve(Number(results[0].total || 0));
            }
        );
    });
}

async function canSendEmail() {
    try {
        const total = await getMonthlyUsage();
        console.log(`Monthly email usage: ${total}/${MONTHLY_LIMIT}`);
        return total < MONTHLY_LIMIT;
    } catch (error) {
        console.error("Email budget check failed:", error.message);
        return false;
    }
}

module.exports = {
    MONTHLY_LIMIT,
    getMonthlyUsage,
    canSendEmail
};