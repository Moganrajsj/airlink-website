"use client";

import React from "react";
import {
    Building2,
    ChevronRight,
    Clock,
    FileText,
    LifeBuoy,
    Search,
    ShieldCheck,
    Wifi,
} from "lucide-react";
import {
    SUPPORT_DEPARTMENTS,
    SUPPORT_DESK,
    type DepartmentId,
} from "@/data/supportDesk";
import styles from "./AiAssistant.module.css";

interface DepartmentMenuProps {
    activeDepartment: DepartmentId | null;
    canReturnToChat: boolean;
    onSelectDepartment: (department: DepartmentId) => void;
    onTrackTicket: () => void;
    onReturnToChat: () => void;
}

function DepartmentIcon({ id }: { id: DepartmentId }) {
    switch (id) {
        case "sales":
            return <Wifi size={17} />;
        case "support":
            return <LifeBuoy size={17} />;
        case "billing":
            return <FileText size={17} />;
        case "business":
            return <Building2 size={17} />;
    }
}

export default function DepartmentMenu({
    activeDepartment,
    canReturnToChat,
    onSelectDepartment,
    onTrackTicket,
    onReturnToChat,
}: DepartmentMenuProps) {
    return (
        <div className={styles.menuArea}>
            {canReturnToChat && (
                <button type="button" className={styles.backLink} onClick={onReturnToChat}>
                    ← Return to conversation
                </button>
            )}

            <div className={styles.welcomeCard}>
                <h3 className={styles.welcomeHeading}>{SUPPORT_DESK.welcomeHeading}</h3>
                <p className={styles.welcomeCopy}>{SUPPORT_DESK.welcomeMessage}</p>
            </div>

            <div className={styles.deptList} role="list" aria-label="Customer Care departments">
                {SUPPORT_DEPARTMENTS.map((dept) => {
                    const isActive = activeDepartment === dept.id;
                    return (
                        <button
                            key={dept.id}
                            type="button"
                            role="listitem"
                            className={`${styles.deptCard} ${isActive ? styles.deptCardActive : ""}`}
                            onClick={() => onSelectDepartment(dept.id)}
                        >
                            <div className={styles.deptIconBox} aria-hidden="true">
                                <DepartmentIcon id={dept.id} />
                            </div>
                            <div className={styles.deptBody}>
                                <div className={styles.deptHeaderRow}>
                                    <span className={styles.deptName}>{dept.name}</span>
                                    {isActive && <span className={styles.deptActiveBadge}>Active</span>}
                                    <ChevronRight size={15} className={styles.deptChevron} aria-hidden="true" />
                                </div>
                                <p className={styles.deptDesc}>{dept.description}</p>
                                <div className={styles.deptMeta}>
                                    <span className={styles.deptMetaItem}>
                                        <Clock size={11} aria-hidden="true" />
                                        {dept.hours}
                                    </span>
                                    <span className={styles.deptMetaSla}>
                                        <ShieldCheck size={11} aria-hidden="true" />
                                        {dept.sla}
                                    </span>
                                </div>
                            </div>
                        </button>
                    );
                })}
            </div>

            <button type="button" className={styles.trackMenuBtn} onClick={onTrackTicket}>
                <div className={styles.trackMenuIcon} aria-hidden="true">
                    <Search size={16} />
                </div>
                <div className={styles.trackMenuBody}>
                    <span className={styles.trackMenuTitle}>Track a ticket</span>
                    <span className={styles.trackMenuSub}>
                        Check live status with your Ticket Number and mobile number
                    </span>
                </div>
                <ChevronRight size={15} className={styles.deptChevron} aria-hidden="true" />
            </button>
        </div>
    );
}
