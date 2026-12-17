
const API_URL = "/api/reviews";

let selectedRating = 0;

// HTML elements
const reviewForm = document.getElementById("reviewForm");
const starRating = document.getElementById("starRating");
const ratingInput = document.getElementById("rating");
const reviewerType = document.getElementById("reviewerType");
const clientField = document.getElementById("clientField");
const clientIdInput = document.getElementById("clientId");
const reviewerName = document.getElementById("reviewerName");
const reviewsList = document.getElementById("reviewsList");
const formMessage = document.getElementById("formMessage");


// ===============================
// STAR RATING
// ===============================

starRating.querySelectorAll("span").forEach(star => {

    star.addEventListener("click", () => {

        selectedRating = Number(star.dataset.rating);

        ratingInput.value = selectedRating;

        updateStars();

    });

});


function updateStars() {

    starRating.querySelectorAll("span").forEach(star => {

        const value = Number(star.dataset.rating);

        star.classList.toggle("active", value <= selectedRating);

    });

}


// ===============================
// REVIEWER TYPE
// ===============================

reviewerType.addEventListener("change", () => {

    const isClient = reviewerType.value === "client";

    clientField.hidden = !isClient;
    clientIdInput.required = isClient;

});


// ===============================
// SUBMIT REVIEW
// ===============================

reviewForm.addEventListener("submit", async (e) => {

    e.preventDefault();

    if (selectedRating === 0) {

        formMessage.textContent = "Please select a star rating.";
        formMessage.style.color = "red";

        return;
    }

    const reviewData = {

        reviewer_name: reviewerName.value.trim(),

        reviewer_type: reviewerType.value,

        rating: selectedRating,

        comment: document.getElementById("comment").value.trim()

    };

    if (reviewData.reviewer_type === "client") {

        reviewData.client_id = Number(clientIdInput.value);

    }

    try {

        const response = await fetch(API_URL, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify(reviewData)

        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Submission failed.");
        }

        formMessage.textContent = "Thank you! Your review has been submitted.";

        formMessage.style.color = "green";

        reviewForm.reset();

        selectedRating = 0;

        ratingInput.value = "";

        updateStars();

        clientField.hidden = true;
        clientIdInput.required = false;

        await loadReviews();

    } catch (error) {

        console.error("Review error:", error);

        formMessage.textContent = error.message;

        formMessage.style.color = "red";

    }

});


// ===============================
// LOAD REVIEWS
// ===============================

async function loadReviews() {

    try {

        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Could not load reviews.");
        }

        const reviews = await response.json();

        displayReviews(reviews);

        updateStatistics(reviews);

    } catch (error) {

        console.error(error);

        reviewsList.textContent = "Unable to load reviews.";

    }

}


// ===============================
// DISPLAY REVIEWS
// ===============================

function displayReviews(reviews) {

    reviewsList.innerHTML = "";

    if (reviews.length === 0) {

        reviewsList.textContent = "No reviews yet. Be the first to review!";

        return;

    }

    reviews.forEach(review => {

        const card = document.createElement("div");

        card.className = "review-card";

        const name = document.createElement("h3");
        name.textContent = review.reviewer_name;

        const type = document.createElement("small");
        type.textContent = review.reviewer_type === "client"
            ? "Registered Client"
            : "Visitor";

        const stars = document.createElement("div");
        stars.className = "stars";
        stars.textContent = "★".repeat(review.rating) +
                            "☆".repeat(5 - review.rating);

        const comment = document.createElement("p");
        comment.textContent = review.comment || "No written comment.";

        const date = document.createElement("small");
        date.textContent = new Date(review.created_at).toLocaleDateString();

        card.append(name, type, stars, comment, date);

        reviewsList.appendChild(card);

    });

}


// ===============================
// UPDATE STATISTICS
// ===============================

function updateStatistics(reviews) {

    const total = reviews.length;

    const average = total
        ? reviews.reduce((sum, review) => sum + Number(review.rating), 0) / total
        : 0;

    document.getElementById("averageRating").textContent =
        average.toFixed(1) + " / 5";

    const fullStars = Math.round(average);

    document.getElementById("averageStars").textContent =
        "★".repeat(fullStars) + "☆".repeat(5 - fullStars);

    document.getElementById("totalReviews").textContent =
        total + (total === 1 ? " Review" : " Reviews");

}


// ===============================
// INITIAL LOAD
// ===============================

loadReviews();
