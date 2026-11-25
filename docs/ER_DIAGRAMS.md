# Entity Relationship Diagrams — Digital-Leap-Internship-Management-System

**Official Title:** Database and Technical Architecture Design for the Digital LEAP Internship Management System  
**Module:** COMP 217 System Analysis and Design, Final Project — Limkokwing University of Creative Technology, Sierra Leone  
**Author:** Leslie M. Macauley

---

## Part A — Conceptual Entity Relationship Diagram (Mermaid)

High-level business entities and how they connect across the LEAP internship lifecycle.

```mermaid
erDiagram
    FACULTY ||--o{ PROGRAMME : "offers"
    PROGRAMME ||--o{ STUDENT : "enrols"
    USER ||--o| STUDENT : "has profile"
    ORGANIZATION ||--o{ USER : "employs supervisor"
    STUDENT ||--o{ PLACEMENT : "applies for"
    ORGANIZATION ||--o{ PLACEMENT : "hosts"
    USER ||--o{ PLACEMENT : "mentors / supervises"
    PLACEMENT ||--o{ FORM : "tracks A2-C"
    PLACEMENT ||--o{ DAILY_LOG : "records"
    PLACEMENT ||--o{ WEEKLY_SUMMARY : "compiles"
    PLACEMENT ||--o{ SUPERVISION_RECORD : "monitored via"
    PLACEMENT ||--o{ EVALUATION : "assessed by D1/D2/SELF"
    PLACEMENT ||--o| ASSESSMENT : "graded on Form E"
    PLACEMENT ||--o| REPORT : "submits"
    USER ||--o{ AUDIT_LOG : "triggers"
```

---

## Part B — Logical ER Diagram with Keys & Cardinalities (3NF, Mermaid)

Matches `db/schema.sql` (`db/digital-leap-internship-management-system.db`) exactly.

```mermaid
erDiagram
    faculties {
        INTEGER id PK
        TEXT code UK
        TEXT name UK
    }

    programmes {
        INTEGER id PK
        INTEGER faculty_id FK
        TEXT code UK
        TEXT name
        TEXT award
    }

    organizations {
        INTEGER id PK
        TEXT name UK
        TEXT sector
        TEXT org_type
        TEXT address
        TEXT town
        TEXT phone
        TEXT contact_person
        TEXT status
    }

    users {
        INTEGER id PK
        TEXT email UK
        TEXT password_hash
        TEXT full_name
        TEXT role
        TEXT phone
        INTEGER faculty_id FK
        INTEGER organization_id FK
        INTEGER is_active
        INTEGER failed_login_count
        TEXT locked_until
    }

    students {
        INTEGER id PK
        INTEGER user_id FK, UK
        TEXT student_no UK
        INTEGER programme_id FK
        INTEGER credits_completed
        REAL gpa
        INTEGER on_probation
        TEXT funding_status
    }

    placements {
        INTEGER id PK
        INTEGER student_id FK
        INTEGER organization_id FK
        TEXT track
        TEXT placement_choice
        TEXT position_title
        TEXT department
        INTEGER mentor_id FK
        INTEGER supervisor_id FK
        TEXT start_date
        TEXT end_date
        TEXT status
        INTEGER approved_by FK
    }

    forms {
        INTEGER id PK
        INTEGER placement_id FK
        TEXT form_code
        TEXT data_json
        TEXT status
        INTEGER submitted_by FK
        INTEGER certified_by FK
    }

    daily_logs {
        INTEGER id PK
        INTEGER placement_id FK
        TEXT log_date
        INTEGER week_no
        REAL hours_worked
        TEXT tasks_performed
        TEXT status
        INTEGER signed_by FK
    }

    weekly_summaries {
        INTEGER id PK
        INTEGER placement_id FK
        INTEGER week_no
        TEXT summary_text
        REAL total_hours
        INTEGER days_logged
    }

    supervision_records {
        INTEGER id PK
        INTEGER placement_id FK
        INTEGER mentor_id FK
        TEXT record_type
        INTEGER week_no
        TEXT record_date
        TEXT method
        INTEGER score
    }

    evaluations {
        INTEGER id PK
        INTEGER placement_id FK
        TEXT form_type
        INTEGER evaluator_id FK
        TEXT scores_json
        REAL total_pct
        INTEGER is_adverse
    }

    assessments {
        INTEGER id PK
        INTEGER placement_id FK, UK
        REAL m1_form_d_pct
        REAL m1_self_eval_pct
        REAL m1_logbook_pct
        REAL m1_total_pct
        REAL m2_total_pct
        TEXT overall_outcome
        INTEGER graded_by FK
    }

    reports {
        INTEGER id PK
        INTEGER placement_id FK, UK
        TEXT original_name
        TEXT stored_name UK
        TEXT mime_type
        INTEGER size_bytes
        TEXT deadline_date
        INTEGER is_late
        INTEGER reviewed_by FK
    }

    audit_logs {
        INTEGER id PK
        INTEGER actor_user_id FK
        TEXT actor_role
        TEXT action
        TEXT entity
        INTEGER entity_id
        TEXT details
        TEXT ip_address
    }

    settings {
        TEXT key PK
        TEXT value
        TEXT description
    }

    faculties ||--o{ programmes : "1:M"
    faculties ||--o{ users : "1:M"
    programmes ||--o{ students : "1:M"
    users ||--o| students : "1:1"
    organizations ||--o{ users : "1:M"
    students ||--o{ placements : "1:M"
    organizations ||--o{ placements : "1:M"
    users ||--o{ placements : "mentor 1:M"
    users ||--o{ placements : "supervisor 1:M"
    placements ||--o{ forms : "1:M"
    placements ||--o{ daily_logs : "1:M"
    placements ||--o{ weekly_summaries : "1:M"
    placements ||--o{ supervision_records : "1:M"
    placements ||--o{ evaluations : "1:M"
    placements ||--o| assessments : "1:1"
    placements ||--o| reports : "1:1"
    users ||--o{ audit_logs : "1:M"
```
