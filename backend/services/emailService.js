
const emailjs = require("@emailjs/nodejs");

// Send email when a fibre fault is detected
exports.sendFaultDetectedEmail = async (alert) => {

    const templateParams = {
        to_email: alert.email,
        client_name: alert.client_name,
        site_name: alert.site_name,
        location: alert.location,
        fault_type: alert.fault_type,
        severity: alert.severity,
        fault_location: alert.fault_location
    };

    return emailjs.send(
        process.env.EMAILJS_SERVICE_ID,
        process.env.EMAILJS_FAULT_TEMPLATE_ID,
        templateParams,
        {
            publicKey: process.env.EMAILJS_PUBLIC_KEY
        }
    );
};


// Send email when a fibre fault is resolved
exports.sendFaultResolvedEmail = async (alert) => {

    const templateParams = {
        to_email: alert.email,
        client_name: alert.client_name,
        site_name: alert.site_name,
        location: alert.location,
        fault_type: alert.fault_type,
        response_notes: alert.response_notes || "No additional notes provided."
    };

    return emailjs.send(
        process.env.EMAILJS_SERVICE_ID,
        process.env.EMAILJS_RESOLVED_TEMPLATE_ID,
        templateParams,
        {
            publicKey: process.env.EMAILJS_PUBLIC_KEY
        }
    );
};
