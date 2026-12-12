"use client";

import React, { useEffect, useState } from "react";
import {
    ArrowLeft,
    ArrowRight,
    Building2,
    Check,
    CheckCircle2,
    Loader2,
    Phone,
} from "lucide-react";
import { createLead } from "@/app/actions/leads";
import { getLeadFormToken } from "@/app/actions/lead-token";
import { normalizeIndianMobile } from "@/lib/validation/phone";
import {
    BUSINESS_QUOTE_OPTIONS,
    ESCALATION_CONTACTS,
    getDepartment,
} from "@/data/supportDesk";
import styles from "./AiAssistant.module.css";

interface BusinessQuoteFormProps {
    transcript: string;
    onBackToChat: () => void;
    onSubmitted?: (company: string, interest: string) => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function buildBusinessQuotePayload(fields: {
    company: string;
    city: string;
    sites: string;
    bandwidth: string;
    services: string[];
    timeline: string;
    notes: string;
    contactName: string;
    mobile: string;
    email: string;
    transcript: string;
}) {
    const cleanCompany = fields.company.trim().slice(0, 120);
    const cleanCity = fields.city.trim().slice(0, 80);
    const selectedServices = fields.services.length > 0 ? fields.services : ["ILL"];
    const primaryService = selectedServices[0];
    const interest = `Business: ${primaryService} ${fields.bandwidth}`.slice(0, 80);

    const summaryLine = [
        `Sites: ${fields.sites}`,
        `Bandwidth: ${fields.bandwidth}`,
        `Services: ${selectedServices.join(", ")}`,
        `Timeline: ${fields.timeline}`,
    ].join(" | ");

    const cleanNotes = fields.notes.trim();
    const parts = [summaryLine];
    if (cleanNotes) {
        parts.push(`Notes: ${cleanNotes}`);
    }
    const cleanTranscript = fields.transcript.trim();
    if (cleanTranscript && !cleanTranscript.startsWith("Customer opened")) {
        parts.push(`Chat context:\n${cleanTranscript}`);
    }

    const message = parts.join("\n").slice(0, 2000);

    return {
        name: fields.contactName.trim(),
        mobile: fields.mobile.trim(),
        phone: fields.mobile.trim(),
        email: fields.email.trim() || undefined,
        company: cleanCompany,
        city: cleanCity,
        interest,
        source: "ai_assistant_b2b" as const,
        message,
    };
}

export default function BusinessQuoteForm({
    transcript,
    onBackToChat,
    onSubmitted,
}: BusinessQuoteFormProps) {
    const businessDept = getDepartment("business");

    const [step, setStep] = useState<1 | 2>(1);

    // Step 1: Company & Requirements
    const [company, setCompany] = useState("");
    const [city, setCity] = useState("");
    const [sites, setSites] = useState<string>(BUSINESS_QUOTE_OPTIONS.sites[0]);
    const [bandwidth, setBandwidth] = useState<string>(BUSINESS_QUOTE_OPTIONS.bandwidth[2]); // 200 Mbps
    const [services, setServices] = useState<string[]>(["ILL"]);
    const [timeline, setTimeline] = useState<string>(BUSINESS_QUOTE_OPTIONS.timeline[1]); // Within 1 month
    const [notes, setNotes] = useState("");
    const [step1Error, setStep1Error] = useState("");

    // Step 2: Contact Details
    const [contactName, setContactName] = useState("");
    const [mobile, setMobile] = useState("");
    const [email, setEmail] = useState("");
    const [honeypot, setHoneypot] = useState("");
    const [formToken, setFormToken] = useState("");

    const [status, setStatus] = useState<"idle" | "saving" | "done" | "error">("idle");
    const [errorMessage, setErrorMessage] = useState("");
    const [submittedInterest, setSubmittedInterest] = useState("");

    useEffect(() => {
        getLeadFormToken().then(setFormToken).catch(() => {});
    }, []);

    const toggleService = (service: string) => {
        setServices((current) =>
            current.includes(service)
                ? current.filter((item) => item !== service)
                : [...current, service]
        );
        setStep1Error("");
    };

    const handleNextStep = (event: React.FormEvent) => {
        event.preventDefault();
        if (company.trim().length < 2) {
            setStep1Error("Please enter your company or organisation name.");
            return;
        }
        if (city.trim().length < 2) {
            setStep1Error("Please enter your city or primary office location.");
            return;
        }
        if (services.length === 0) {
            setStep1Error("Please select at least one required service.");
            return;
        }
        setStep1Error("");
        setErrorMessage("");
        setStep(2);
    };

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (status === "saving") return;

        if (contactName.trim().length < 2) {
            setStatus("error");
            setErrorMessage("Please enter the contact person's full name.");
            return;
        }

        const phoneCheck = normalizeIndianMobile(mobile);
        if (!phoneCheck.valid) {
            setStatus("error");
            setErrorMessage(phoneCheck.reason ?? "Please enter a valid 10-digit Indian mobile number.");
            return;
        }

        if (email.trim() && !EMAIL_PATTERN.test(email.trim())) {
            setStatus("error");
            setErrorMessage("Please enter a valid business email address, or leave the field blank.");
            return;
        }

        setStatus("saving");
        setErrorMessage("");

        const payload = buildBusinessQuotePayload({
            company,
            city,
            sites,
            bandwidth,
            services,
            timeline,
            notes,
            contactName,
            mobile,
            email,
            transcript,
        });

        const result = await createLead({
            ...payload,
            honeypot,
            formToken,
        });

        if (result.success) {
            setSubmittedInterest(payload.interest);
            setStatus("done");
            onSubmitted?.(payload.company, payload.interest);
        } else {
            setStatus("error");
            setErrorMessage(result.error || "Unable to submit your request at this time. Please try again.");
        }
    };

    if (status === "done") {
        return (
            <div className={styles.success}>
                <div className={styles.successIcon}>
                    <CheckCircle2 size={30} />
                </div>
                <h3>Business Quote Request Received</h3>
                <p>
                    Thank you, {contactName.trim()}. Your enquiry for <strong>{company.trim()}</strong> ({submittedInterest})
                    has been assigned to our Enterprise desk.
                </p>
                <div className={styles.b2bReceiptBox}>
                    <div>
                        <span>Response commitment</span>
                        <strong>{businessDept.sla}</strong>
                    </div>
                    <div>
                        <span>Desk hours</span>
                        <strong>{businessDept.hours}</strong>
                    </div>
                </div>
                <p>
                    For urgent requirements, call our NOC &amp; Enterprise desk directly on{" "}
                    <strong>{ESCALATION_CONTACTS.nocPhoneDisplay}</strong>.
                </p>
                <button type="button" className={styles.secondaryBtn} onClick={onBackToChat}>
                    Return to Business Chat
                </button>
            </div>
        );
    }

    return (
        <div>
            <button type="button" className={styles.backLink} onClick={onBackToChat}>
                ← Chat with Business desk
            </button>

            <div className={styles.b2bHeader}>
                <div className={styles.b2bTitleRow}>
                    <Building2 size={17} className={styles.b2bTitleIcon} aria-hidden="true" />
                    <h3 className={styles.leadTitle}>Business Quote Request</h3>
                </div>
                <p className={styles.leadSubtitle}>
                    Dedicated leased lines, static IP, SD-WAN and multi-site proposals.{" "}
                    {businessDept.sla} ({businessDept.hours}).
                </p>
            </div>

            {/* 2-Step Indicator */}
            <div className={styles.stepBar} aria-label={`Step ${step} of 2`}>
                <div className={`${styles.stepPill} ${step === 1 ? styles.stepPillCurrent : styles.stepPillDone}`}>
                    <span className={styles.stepNum}>{step > 1 ? <Check size={11} /> : "1"}</span>
                    <span>Requirements</span>
                </div>
                <span className={styles.stepDivider} aria-hidden="true" />
                <div className={`${styles.stepPill} ${step === 2 ? styles.stepPillCurrent : ""}`}>
                    <span className={styles.stepNum}>2</span>
                    <span>Contact Details</span>
                </div>
            </div>

            {step === 1 ? (
                <form className={styles.leadForm} onSubmit={handleNextStep} noValidate>
                    <label className={styles.field}>
                        <span>Company name *</span>
                        <input
                            type="text"
                            value={company}
                            onChange={(event) => {
                                setCompany(event.target.value);
                                setStep1Error("");
                            }}
                            placeholder="e.g. Acme Manufacturing Pvt. Ltd."
                            required
                            maxLength={120}
                            autoComplete="organization"
                        />
                    </label>

                    <label className={styles.field}>
                        <span>City / primary location *</span>
                        <input
                            type="text"
                            value={city}
                            onChange={(event) => {
                                setCity(event.target.value);
                                setStep1Error("");
                            }}
                            placeholder="e.g. Guindy, Chennai or SIPCOT, Dharmapuri"
                            required
                            maxLength={80}
                            autoComplete="address-level2"
                        />
                    </label>

                    <div className={styles.fieldRow}>
                        <label className={styles.field}>
                            <span>Number of sites</span>
                            <select value={sites} onChange={(event) => setSites(event.target.value)}>
                                {BUSINESS_QUOTE_OPTIONS.sites.map((option) => (
                                    <option key={option} value={option}>
                                        {option}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label className={styles.field}>
                            <span>Bandwidth</span>
                            <select value={bandwidth} onChange={(event) => setBandwidth(event.target.value)}>
                                {BUSINESS_QUOTE_OPTIONS.bandwidth.map((option) => (
                                    <option key={option} value={option}>
                                        {option}
                                    </option>
                                ))}
                            </select>
                        </label>
                    </div>

                    <div className={styles.field}>
                        <span>Services required *</span>
                        <div className={styles.serviceGrid} role="group" aria-label="Required business services">
                            {BUSINESS_QUOTE_OPTIONS.services.map((service) => {
                                const selected = services.includes(service);
                                return (
                                    <button
                                        key={service}
                                        type="button"
                                        className={`${styles.serviceToggle} ${
                                            selected ? styles.serviceToggleActive : ""
                                        }`}
                                        aria-pressed={selected}
                                        onClick={() => toggleService(service)}
                                    >
                                        {selected && <Check size={12} aria-hidden="true" />}
                                        {service}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <label className={styles.field}>
                        <span>Target timeline</span>
                        <select value={timeline} onChange={(event) => setTimeline(event.target.value)}>
                            {BUSINESS_QUOTE_OPTIONS.timeline.map((option) => (
                                <option key={option} value={option}>
                                    {option}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className={styles.field}>
                        <span>Additional notes (optional)</span>
                        <textarea
                            value={notes}
                            onChange={(event) => setNotes(event.target.value)}
                            placeholder="Redundancy requirements, static IP subnet, building floor or PIN code..."
                            maxLength={600}
                        />
                    </label>

                    {step1Error && <p className={styles.formError}>{step1Error}</p>}

                    <button type="submit" className={styles.submitBtn}>
                        Continue to Contact Details <ArrowRight size={15} aria-hidden="true" />
                    </button>
                </form>
            ) : (
                <form className={styles.leadForm} onSubmit={handleSubmit} noValidate>
                    {/* Hidden Honeypot */}
                    <div
                        aria-hidden="true"
                        style={{
                            position: "absolute",
                            left: "-9999px",
                            width: 1,
                            height: 1,
                            overflow: "hidden",
                        }}
                    >
                        <label htmlFor="b2b-company-website">Company website</label>
                        <input
                            id="b2b-company-website"
                            type="text"
                            name="company_website"
                            tabIndex={-1}
                            autoComplete="off"
                            value={honeypot}
                            onChange={(event) => setHoneypot(event.target.value)}
                        />
                    </div>

                    {/* Step 1 Summary Box */}
                    <div className={styles.b2bSummaryBox}>
                        <div className={styles.b2bSummaryTop}>
                            <strong>{company.trim()}</strong>
                            <button
                                type="button"
                                className={styles.b2bEditBtn}
                                onClick={() => setStep(1)}
                            >
                                Edit
                            </button>
                        </div>
                        <p className={styles.b2bSummaryMeta}>
                            {city.trim()} · {sites} site(s) · {bandwidth} · {services.join(", ")} · {timeline}
                        </p>
                    </div>

                    <label className={styles.field}>
                        <span>Contact person *</span>
                        <input
                            type="text"
                            value={contactName}
                            onChange={(event) => {
                                setContactName(event.target.value);
                                if (status === "error") setStatus("idle");
                            }}
                            placeholder="Full name"
                            required
                            maxLength={80}
                            autoComplete="name"
                        />
                    </label>

                    <label className={styles.field}>
                        <span>Mobile number *</span>
                        <input
                            type="tel"
                            value={mobile}
                            onChange={(event) => {
                                setMobile(event.target.value);
                                if (status === "error") setStatus("idle");
                            }}
                            placeholder="10-digit Indian mobile number"
                            required
                            minLength={10}
                            maxLength={15}
                            inputMode="tel"
                            autoComplete="tel"
                        />
                    </label>

                    <label className={styles.field}>
                        <span>Business email (optional)</span>
                        <input
                            type="email"
                            value={email}
                            onChange={(event) => {
                                setEmail(event.target.value);
                                if (status === "error") setStatus("idle");
                            }}
                            placeholder="name@company.com"
                            maxLength={120}
                            autoComplete="email"
                        />
                    </label>

                    {status === "error" && errorMessage && (
                        <p className={styles.formError}>{errorMessage}</p>
                    )}

                    <div className={styles.b2bActionRow}>
                        <button
                            type="button"
                            className={styles.b2bPrevBtn}
                            onClick={() => setStep(1)}
                            disabled={status === "saving"}
                        >
                            <ArrowLeft size={14} aria-hidden="true" /> Back
                        </button>
                        <button
                            type="submit"
                            className={styles.submitBtn}
                            style={{ flex: 1, marginTop: 0 }}
                            disabled={status === "saving"}
                        >
                            {status === "saving" ? (
                                <Loader2 size={15} className={styles.spin} />
                            ) : (
                                <Phone size={15} />
                            )}
                            {status === "saving" ? "Submitting..." : "Submit Quote Request"}
                        </button>
                    </div>

                    <p className={styles.consent}>
                        By submitting, you consent to Airlink Broadband contacting you regarding this enterprise enquiry.
                    </p>
                </form>
            )}
        </div>
    );
}
