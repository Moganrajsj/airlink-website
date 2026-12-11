-- Airlink AI Customer Support & Ticketing tables.
-- Additive only: introduces SupportTicket and TicketEvent without altering existing tables.
-- Apply with:
--   npx prisma db execute --file prisma/sql/20261211_support_tickets.sql --schema prisma/schema.prisma
-- Or:
--   npx prisma db push

CREATE TABLE IF NOT EXISTS `SupportTicket` (
    `id` VARCHAR(191) NOT NULL,
    `ticketNumber` VARCHAR(191) NOT NULL,
    `customerName` VARCHAR(191) NOT NULL,
    `mobile` VARCHAR(191) NOT NULL,
    `phoneNormalized` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NULL,
    `customerId` VARCHAR(191) NULL,
    `city` VARCHAR(191) NOT NULL,
    `address` VARCHAR(191) NULL,
    `category` VARCHAR(191) NOT NULL,
    `subject` VARCHAR(191) NOT NULL,
    `description` TEXT NOT NULL,
    `chatTranscript` TEXT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'open',
    `priority` VARCHAR(191) NOT NULL DEFAULT 'medium',
    `source` VARCHAR(191) NOT NULL DEFAULT 'ai_assistant',
    `aiSummary` TEXT NULL,
    `aiSuggestedAction` TEXT NULL,
    `aiCategory` VARCHAR(191) NULL,
    `aiPriority` VARCHAR(191) NULL,
    `aiConfidence` VARCHAR(191) NULL,
    `aiStatus` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `aiTriagedAt` DATETIME(3) NULL,
    `assignedTo` VARCHAR(191) NULL,
    `publicNote` TEXT NULL,
    `internalNotes` TEXT NULL,
    `resolvedAt` DATETIME(3) NULL,
    `closedAt` DATETIME(3) NULL,
    `ipHash` VARCHAR(191) NULL,
    `userAgentHash` VARCHAR(191) NULL,
    `botRisk` INTEGER NOT NULL DEFAULT 0,
    `duplicateOfId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `SupportTicket_ticketNumber_key`(`ticketNumber`),
    INDEX `SupportTicket_status_priority_idx`(`status`, `priority`),
    INDEX `SupportTicket_phoneNormalized_idx`(`phoneNormalized`),
    INDEX `SupportTicket_category_idx`(`category`),
    INDEX `SupportTicket_createdAt_idx`(`createdAt`),
    INDEX `SupportTicket_duplicateOfId_idx`(`duplicateOfId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `TicketEvent` (
    `id` VARCHAR(191) NOT NULL,
    `ticketId` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `actor` VARCHAR(191) NULL,
    `payload` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `TicketEvent_ticketId_createdAt_idx`(`ticketId`, `createdAt`),
    INDEX `TicketEvent_type_createdAt_idx`(`type`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `TicketEvent`
    ADD CONSTRAINT `TicketEvent_ticketId_fkey`
    FOREIGN KEY (`ticketId`) REFERENCES `SupportTicket`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;
