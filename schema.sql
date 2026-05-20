-- National Groundnut Intelligence Platform — Database Schema
-- Location: /schema.sql
-- Production Grade, Raw SQL Only

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Drop existing tables/enums if they exist (for clean setup/reset)
DROP TABLE IF EXISTS admin_actions CASCADE;
DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS sms_logs CASCADE;
DROP TABLE IF EXISTS industrial_monthly_reports CASCADE;
DROP TABLE IF EXISTS oil_processing_companies CASCADE;
DROP TABLE IF EXISTS payments CASCADE;
DROP TABLE IF EXISTS platform_settings CASCADE;
DROP TABLE IF EXISTS farmer_production_history CASCADE;
DROP TABLE IF EXISTS farmer_farms CASCADE;
DROP TABLE IF EXISTS farmers CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS lgas CASCADE;
DROP TABLE IF EXISTS states CASCADE;

-- 1. STATES Table
CREATE TABLE states (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    code VARCHAR(5) NOT NULL UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. LGAS Table
CREATE TABLE lgas (
    id SERIAL PRIMARY KEY,
    state_id INT NOT NULL REFERENCES states(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_state_lga UNIQUE (state_id, name)
);

-- 3. USERS Table
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE,
    phone_number VARCHAR(20) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('OVERSEER', 'SUPER_ADMIN', 'ADMIN', 'FARMER')),
    full_name VARCHAR(255) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. FARMERS Table
-- 4. OIL PROCESSING COMPANIES Table
CREATE TABLE oil_processing_companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_name VARCHAR(255) NOT NULL UNIQUE,
    slug VARCHAR(255) NOT NULL UNIQUE,
    description TEXT NOT NULL,
    state_id INT REFERENCES states(id) ON DELETE SET NULL,
    lga_id INT REFERENCES lgas(id) ON DELETE SET NULL,
    address TEXT,
    processing_capacity_mt NUMERIC(14, 2) NOT NULL DEFAULT 0,
    company_category VARCHAR(50) NOT NULL DEFAULT 'MID_SCALE'
      CHECK (company_category IN ('LARGE_SCALE', 'MID_SCALE', 'SMALL_SCALE', 'COTTAGE_CLUSTER')),
    contact_email VARCHAR(255),
    contact_phone VARCHAR(30),
    logo_url TEXT,
    established_year INT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. INDUSTRIAL MONTHLY REPORTS Table
CREATE TABLE industrial_monthly_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES oil_processing_companies(id) ON DELETE CASCADE,
    reporting_month INT NOT NULL CHECK (reporting_month BETWEEN 1 AND 12),
    reporting_year INT NOT NULL CHECK (reporting_year BETWEEN 2000 AND 2100),
    raw_groundnut_mt NUMERIC(14, 2) NOT NULL CHECK (raw_groundnut_mt >= 0),
    source_state_id INT REFERENCES states(id) ON DELETE SET NULL,
    source_lga_id INT REFERENCES lgas(id) ON DELETE SET NULL,
    oil_output_mt NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (oil_output_mt >= 0),
    oil_output_liters NUMERIC(16, 2) NOT NULL DEFAULT 0 CHECK (oil_output_liters >= 0),
    oil_output_jerrycans NUMERIC(16, 2) NOT NULL DEFAULT 0 CHECK (oil_output_jerrycans >= 0),
    byproduct_output_mt NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (byproduct_output_mt >= 0),
    avg_seed_cost_per_mt NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (avg_seed_cost_per_mt >= 0),
    operating_cost NUMERIC(16, 2) NOT NULL DEFAULT 0 CHECK (operating_cost >= 0),
    selling_price_per_liter NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (selling_price_per_liter >= 0),
    estimated_revenue NUMERIC(16, 2) NOT NULL DEFAULT 0,
    estimated_profit NUMERIC(16, 2) NOT NULL DEFAULT 0,
    estimated_profit_margin NUMERIC(8, 2) NOT NULL DEFAULT 0,
    data_source VARCHAR(30) NOT NULL DEFAULT 'DEMO'
      CHECK (data_source IN ('DEMO', 'MANUAL_ADMIN', 'ENUMERATOR')),
    is_estimated BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_company_period UNIQUE (company_id, reporting_month, reporting_year)
);

-- 6. FARMERS Table
CREATE TABLE farmers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    farmer_id VARCHAR(50) UNIQUE, -- Generated post-approval: GNF-{STATE}-{YEAR}-XXXXXX
    state_id INT REFERENCES states(id) ON DELETE SET NULL,
    lga_id INT REFERENCES lgas(id) ON DELETE SET NULL,
    profile_photo_url TEXT,
    identity_type VARCHAR(50), -- e.g., NIN, BVN, Voter Card
    identity_url TEXT,         -- Cloudinary URL
    is_identity_verified BOOLEAN DEFAULT FALSE,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING_PAYMENT' CHECK (status IN ('PENDING_PAYMENT', 'PAYMENT_PENDING_APPROVAL', 'ACTIVE', 'REJECTED')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. FARMER FARMS Table
CREATE TABLE farmer_farms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farmer_id UUID NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
    farm_name VARCHAR(255) NOT NULL,
    size_hectares NUMERIC(10, 2) NOT NULL,
    latitude NUMERIC(10, 8),
    longitude NUMERIC(11, 8),
    crop_variety VARCHAR(100) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. FARMER PRODUCTION HISTORY Table
CREATE TABLE farmer_production_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farmer_id UUID NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
    year INT NOT NULL,
    bags_harvested INT NOT NULL,
    yield_kg NUMERIC(10, 2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_farmer_year UNIQUE (farmer_id, year)
);

-- 9. PLATFORM SETTINGS Table
CREATE TABLE platform_settings (
    id SERIAL PRIMARY KEY,
    paid_registration BOOLEAN NOT NULL DEFAULT TRUE,
    registration_fee NUMERIC(10, 2) NOT NULL DEFAULT 5000.00,
    bank_name VARCHAR(100) NOT NULL DEFAULT 'Central Bank of Nigeria',
    account_name VARCHAR(100) NOT NULL DEFAULT 'National Groundnut Development Registry',
    account_number VARCHAR(20) NOT NULL DEFAULT '1234567890',
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 10. PAYMENTS Table
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farmer_id UUID NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
    payment_reference VARCHAR(100) NOT NULL UNIQUE,
    uploaded_receipt TEXT NOT NULL, -- Full name, Invoice string or Reference detail
    amount NUMERIC(10, 2) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_at TIMESTAMP WITH TIME ZONE,
    rejection_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 11. SMS LOGS Table
CREATE TABLE sms_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phone_number VARCHAR(20) NOT NULL,
    message TEXT NOT NULL,
    delivery_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (delivery_status IN ('PENDING', 'SENT', 'FAILED')),
    provider_response TEXT,
    sent_by UUID REFERENCES users(id) ON DELETE SET NULL,
    sent_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 12. AUDIT LOGS Table
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    performed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    action_type VARCHAR(100) NOT NULL, -- e.g., 'USER_REGISTER', 'PAYMENT_APPROVE', 'FARMER_UPDATE', 'SETTINGS_OVERRIDE'
    entity_affected VARCHAR(100) NOT NULL, -- e.g., 'users', 'payments', 'farmers', 'platform_settings'
    previous_value JSONB,
    new_value JSONB,
    ip_address VARCHAR(45),
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 13. ADMIN ACTIONS Table
CREATE TABLE admin_actions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    action_details TEXT NOT NULL,
    target_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- --- SEED DATA ---

-- Seed Groundnut-producing States
INSERT INTO states (name, code) VALUES
('Kaduna', 'KD'),
('Kano', 'KN'),
('Katsina', 'KT'),
('Jigawa', 'JG'),
('Gombe', 'GB'),
('Kebbi', 'KB'),
('Sokoto', 'SK')
ON CONFLICT (code) DO NOTHING;

-- Seed LGAs for Kaduna (KD)
INSERT INTO lgas (state_id, name) VALUES
((SELECT id FROM states WHERE code = 'KD'), 'Birnin Gwari'),
((SELECT id FROM states WHERE code = 'KD'), 'Chikun'),
((SELECT id FROM states WHERE code = 'KD'), 'Giwa'),
((SELECT id FROM states WHERE code = 'KD'), 'Igabi'),
((SELECT id FROM states WHERE code = 'KD'), 'Ikara'),
((SELECT id FROM states WHERE code = 'KD'), 'Jaba'),
((SELECT id FROM states WHERE code = 'KD'), 'Jema''a'),
((SELECT id FROM states WHERE code = 'KD'), 'Kachia'),
((SELECT id FROM states WHERE code = 'KD'), 'Kaduna North'),
((SELECT id FROM states WHERE code = 'KD'), 'Kaduna South'),
((SELECT id FROM states WHERE code = 'KD'), 'Kajuru'),
((SELECT id FROM states WHERE code = 'KD'), 'Kaura'),
((SELECT id FROM states WHERE code = 'KD'), 'Kauru'),
((SELECT id FROM states WHERE code = 'KD'), 'Kubau'),
((SELECT id FROM states WHERE code = 'KD'), 'Kudan'),
((SELECT id FROM states WHERE code = 'KD'), 'Lere'),
((SELECT id FROM states WHERE code = 'KD'), 'Makarfi'),
((SELECT id FROM states WHERE code = 'KD'), 'Sabon Gari'),
((SELECT id FROM states WHERE code = 'KD'), 'Sanga'),
((SELECT id FROM states WHERE code = 'KD'), 'Soba'),
((SELECT id FROM states WHERE code = 'KD'), 'Zangon Kataf'),
((SELECT id FROM states WHERE code = 'KD'), 'Zaria');

-- Seed LGAs for Kano (KN)
INSERT INTO lgas (state_id, name) VALUES
((SELECT id FROM states WHERE code = 'KN'), 'Fagge'),
((SELECT id FROM states WHERE code = 'KN'), 'Dala'),
((SELECT id FROM states WHERE code = 'KN'), 'Gwale'),
((SELECT id FROM states WHERE code = 'KN'), 'Kano Municipal'),
((SELECT id FROM states WHERE code = 'KN'), 'Nassarawa'),
((SELECT id FROM states WHERE code = 'KN'), 'Tarauni'),
((SELECT id FROM states WHERE code = 'KN'), 'Ungogo'),
((SELECT id FROM states WHERE code = 'KN'), 'Kumbotso'),
((SELECT id FROM states WHERE code = 'KN'), 'Rano'),
((SELECT id FROM states WHERE code = 'KN'), 'Doguwa');

-- Seed LGAs for Katsina (KT)
INSERT INTO lgas (state_id, name) VALUES
((SELECT id FROM states WHERE code = 'KT'), 'Katsina'),
((SELECT id FROM states WHERE code = 'KT'), 'Funtua'),
((SELECT id FROM states WHERE code = 'KT'), 'Daura'),
((SELECT id FROM states WHERE code = 'KT'), 'Bakori'),
((SELECT id FROM states WHERE code = 'KT'), 'Danja');

-- Seed LGAs for Jigawa (JG)
INSERT INTO lgas (state_id, name) VALUES
((SELECT id FROM states WHERE code = 'JG'), 'Dutse'),
((SELECT id FROM states WHERE code = 'JG'), 'Hadejia'),
((SELECT id FROM states WHERE code = 'JG'), 'Kazaure'),
((SELECT id FROM states WHERE code = 'JG'), 'Gumel'),
((SELECT id FROM states WHERE code = 'JG'), 'Birnin Kudu');

-- Seed LGAs for Gombe (GB)
INSERT INTO lgas (state_id, name) VALUES
((SELECT id FROM states WHERE code = 'GB'), 'Gombe'),
((SELECT id FROM states WHERE code = 'GB'), 'Akko'),
((SELECT id FROM states WHERE code = 'GB'), 'Balanga'),
((SELECT id FROM states WHERE code = 'GB'), 'Billiri'),
((SELECT id FROM states WHERE code = 'GB'), 'Dukku');

-- Seed Default Platform Settings
INSERT INTO platform_settings (paid_registration, registration_fee, bank_name, account_name, account_number)
VALUES (TRUE, 5000.00, 'Central Bank of Nigeria', 'National Groundnut Association Development Fund', '1029384756');

-- --- DATABASE INDEXES FOR SCALABILITY ---
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_oil_processing_companies_state ON oil_processing_companies(state_id);
CREATE INDEX idx_oil_processing_companies_category ON oil_processing_companies(company_category);
CREATE INDEX idx_oil_processing_companies_is_active ON oil_processing_companies(is_active);
CREATE INDEX idx_industrial_reports_company_period ON industrial_monthly_reports(company_id, reporting_year, reporting_month);
CREATE INDEX idx_industrial_reports_source ON industrial_monthly_reports(data_source, is_estimated);
CREATE INDEX idx_industrial_reports_state ON industrial_monthly_reports(source_state_id, source_lga_id);
CREATE INDEX idx_farmers_status ON farmers(status);
CREATE INDEX idx_farmers_farmer_id ON farmers(farmer_id);
CREATE INDEX idx_farmers_state_lga ON farmers(state_id, lga_id);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_payments_reference ON payments(payment_reference);
CREATE INDEX idx_sms_logs_phone ON sms_logs(phone_number);
CREATE INDEX idx_audit_logs_action ON audit_logs(action_type);
CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_affected);
CREATE INDEX idx_audit_logs_timestamp ON audit_logs(timestamp);
