"use client";

import React from "react";
import {
    AlertTriangle,
    Mail,
    MessageSquare,
    Phone,
    ShieldAlert,
} from "lucide-react";
import { ESCALATION_CONTACTS } from "@/data/supportDesk";
import styles from "./AiAssistant.module.css";

interface EscalationCardProps {
    issueSummary?: string;
    onPriorityTicket: () => void;
}

export default function EscalationCard({
    issueSummary,
    onPriorityTicket,
}: EscalationCardProps) {
    const waText = issueSummary
        ? `Escalation Request - Airlink Customer Care: ${issueSummary.slice(0, 220)}`
        : "Escalation Request - I require priority assistance from Airlink Customer Care.";

    const waHref = `https://wa.me/${ESCALATION_CONTACTS.whatsappNumber}?text=${encodeURIComponent(
        waText
    )}`;
    const mailHref = `mailto:${ESCALATION_CONTACTS.email}?subject=${encodeURIComponent(
        "Priority Escalation - Airlink Customer Care"
    )}`;

    return (
        <div className={styles.escalationCard} role="region" aria-label="Priority escalation options">
            <div className={styles.escalationHeader}>
                <span className={styles.escalationTitle}>
                    <ShieldAlert size={15} aria-hidden="true" />
                    Priority Escalation
                </span>
                <span className={styles.escalationBadge}>Direct Desk</span>
            </div>

            <p className={styles.escalationCopy}>
                We apologise for the inconvenience. You may escalate this matter directly through any of the
                priority channels below.
            </p>

            <button
                type="button"
                className={styles.escalationPrimaryBtn}
                onClick={onPriorityTicket}
            >
                <AlertTriangle size={14} aria-hidden="true" />
                Log Priority Support Ticket
            </button>

            <div className={styles.escalationChannels}>
                <a href={`tel:${ESCALATION_CONTACTS.nocPhone}`} className={styles.escalationChannelLink}>
                    <Phone size={14} className={styles.escalationChannelIcon} aria-hidden="true" />
                    <span className={styles.escalationChannelText}>
                        <strong>Call NOC ({ESCALATION_CONTACTS.nocPhoneDisplay})</strong>
                        <span>{ESCALATION_CONTACTS.nocLabel}</span>
                    </span>
                </a>

                <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.escalationChannelLink}
                >
                    <MessageSquare size={14} className={styles.escalationChannelIcon} aria-hidden="true" />
                    <span className={styles.escalationChannelText}>
                        <strong>WhatsApp Support ({ESCALATION_CONTACTS.whatsappDisplay})</strong>
                        <span>Direct messaging with our support desk</span>
                    </span>
                </a>

                <a href={mailHref} className={styles.escalationChannelLink}>
                    <Mail size={14} className={styles.escalationChannelIcon} aria-hidden="true" />
                    <span className={styles.escalationChannelText}>
                        <strong>Email ({ESCALATION_CONTACTS.email})</strong>
                        <span>Formal written escalation and account review</span>
                    </span>
                </a>
            </div>
        </div>
    );
}
