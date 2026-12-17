
const db = require("../config/db");

// Submit a review
exports.submitReview = (req, res) => {
    const {
        reviewer_name,
        reviewer_type,
        client_id,
        rating,
        comment
    } = req.body;

    // Validate required fields
    if (!reviewer_name || !reviewer_type || !rating) {
        return res.status(400).json({
            message: "Please provide your name, review type and rating."
        });
    }

    if (!["client", "visitor"].includes(reviewer_type)) {
        return res.status(400).json({
            message: "Invalid reviewer type."
        });
    }

    if (!Number.isInteger(Number(rating)) ||
        Number(rating) < 1 || Number(rating) > 5) {
        return res.status(400).json({
            message: "Rating must be between 1 and 5."
        });
    }

    if (reviewer_type === "client" && !client_id) {
        return res.status(400).json({
            message: "Client ID is required."
        });
    }

    const name = String(reviewer_name).trim();

    if (!name || name.length > 150) {
        return res.status(400).json({
            message: "Please provide a valid name."
        });
    }

    const saveReview = () => {
        const sql = `
            INSERT INTO reviews
            (client_id, reviewer_name, reviewer_type, rating, comment)
            VALUES (?, ?, ?, ?, ?)
        `;

        db.query(
            sql,
            [
                reviewer_type === "client" ? client_id : null,
                name,
                reviewer_type,
                Number(rating),
                comment ? String(comment).trim() : null
            ],
            (err, result) => {
                if (err) {
                    console.error("Review submission error:", err);
                    return res.status(500).json({
                        message: "Could not submit review."
                    });
                }

                res.status(201).json({
                    message: "Review submitted successfully!",
                    review_id: result.insertId
                });
            }
        );
    };

    if (reviewer_type === "client") {
        db.query(
            "SELECT id, name FROM clients WHERE id = ?",
            [client_id],
            (err, results) => {
                if (err) {
                    return res.status(500).json({
                        message: "Could not verify client."
                    });
                }

                if (!results.length) {
                    return res.status(404).json({
                        message: "Client not found."
                    });
                }

                saveReview();
            }
        );
    } else {
        saveReview();
    }
};


// Get all reviews
exports.getReviews = (req, res) => {
    const sql = `
        SELECT id, reviewer_name, reviewer_type,
               rating, comment, created_at
        FROM reviews
        ORDER BY created_at DESC
    `;

    db.query(sql, (err, results) => {
        if (err) {
            console.error("Fetching reviews error:", err);
            return res.status(500).json({
                message: "Could not retrieve reviews."
            });
        }

        res.json(results);
    });
};


// Get review statistics
exports.getReviewStats = (req, res) => {
    const sql = `
        SELECT
            COUNT(*) AS total_reviews,
            ROUND(AVG(rating), 1) AS average_rating
        FROM reviews
    `;

    db.query(sql, (err, results) => {
        if (err) {
            return res.status(500).json({
                message: "Could not retrieve review statistics."
            });
        }

        res.json(results[0]);
    });
};
