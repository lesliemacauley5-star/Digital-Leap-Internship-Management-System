-- Migration 002: reference data that the system cannot run without.
-- Values come straight from the LEAP Guidebook (Form E, Appendix X, s4.1-4.3, s4.9).

INSERT INTO roles (id, code, name) VALUES
 (1, 'student', 'Student (Intern)'),
 (2, 'coordinator', 'Internship Coordinator / Faculty Coordinator'),
 (3, 'mentor', 'Faculty Mentor (Academic Supervisor)'),
 (4, 'industry_supervisor', 'Agency / Industry Supervisor'),
 (5, 'head_of_faculty', 'Head of Faculty'),
 (6, 'management', 'University Management (Pro VC Academic / LEAP Manager)'),
 (7, 'admin', 'System Administrator');

INSERT INTO tracks (id, code, name, description) VALUES
 (1, 'EXTERNAL', 'External Placement', 'Placement within industry. The mentor keeps periodic contact with the intern and the industry supervisor.'),
 (2, 'INHOUSE', 'In-house Acceleration Programme', 'On-campus acceleration platform working on real industry projects. The mentor is in daily contact.');

-- Form E weightings. Module 1 = Practical Internship (4 credits); Module 2 = Internship Report (2 credits).
INSERT INTO assessment_components (module_no, code, label, weight_pct, source, sort_order) VALUES
 (1, 'M1_FORM_D',  'Form D evaluation (week 12)', 40, 'D2', 1),
 (1, 'M1_SELF',    'Student self evaluation', 10, 'SELF', 2),
 (1, 'M1_LOGBOOK', 'Log book (diary)', 50, 'MANUAL', 3),
 (2, 'M2_INTRO',        'Introduction', 5, 'MANUAL', 1),
 (2, 'M2_ORGANIZATION', 'The organisation (background)', 15, 'MANUAL', 2),
 (2, 'M2_POSITION',     'Internship position (relevance to field of study, knowledge gained)', 20, 'MANUAL', 3),
 (2, 'M2_DIFFICULTIES', 'Difficulties and problems', 10, 'MANUAL', 4),
 (2, 'M2_ENVIRONMENT',  'The work environment', 10, 'MANUAL', 5),
 (2, 'M2_EVALUATION',   'Evaluation (about the internship)', 20, 'MANUAL', 6),
 (2, 'M2_CONCLUSION',   'Conclusion', 5, 'MANUAL', 7),
 (2, 'M2_LAYOUT',       'Layout (page numbers, labelling, grammar, organisation, justification), additional materials, colour/visuals', 15, 'MANUAL', 8);

-- Forms D1/D2 are listed in the guidebook contents but missing from the PDF.
-- These criteria follow s4.9(a): "the student's attitude and performance while on internship".
INSERT INTO evaluation_criteria (form_group, code, label, sort_order) VALUES
 ('D', 'PUNCTUALITY',  'Punctuality and attendance', 1),
 ('D', 'ATTITUDE',     'Attitude towards work', 2),
 ('D', 'INITIATIVE',   'Initiative and resourcefulness', 3),
 ('D', 'INSTRUCTIONS', 'Ability to follow instructions', 4),
 ('D', 'QUALITY',      'Quality of work produced', 5),
 ('D', 'KNOWLEDGE',    'Technical and job knowledge', 6),
 ('D', 'COMMUNICATION','Communication skills', 7),
 ('D', 'TEAMWORK',     'Teamwork and relationship with staff', 8),
 ('D', 'CONDUCT',      'Dress, etiquette and professional conduct', 9),
 ('D', 'LEARNING',     'Willingness to learn and accept feedback', 10),
 ('SELF', 'OBJECTIVES', 'I achieved the objectives I set before the internship', 1),
 ('SELF', 'THEORY',     'I applied what I learned in class to real work', 2),
 ('SELF', 'SKILLS',     'I developed new technical skills', 3),
 ('SELF', 'TIME',       'I managed my time and was punctual', 4),
 ('SELF', 'COMMS',      'I communicated clearly with supervisors and colleagues', 5),
 ('SELF', 'TEAM',       'I worked well as part of a team', 6),
 ('SELF', 'CONDUCT',    'I behaved professionally and followed the chain of command', 7),
 ('SELF', 'OVERALL',    'Overall, the internship was a valuable learning experience', 8);

INSERT INTO settings (key, value, description) VALUES
 ('semester_start_date', '2026-10-05', 'Monday of Week 1 for the current internship semester. All 16-week timelines are calculated from this date.'),
 ('semester_label', 'Semester 8 Internship 2026/27', 'Label printed on forms and reports.'),
 ('simulated_today', '', 'Demo clock. Leave blank to use the real date. Set a date (YYYY-MM-DD) to show the system as it would look on that day.'),
 ('min_credits', '78', 'Minimum credits completed to enrol for internship (Guidebook s4.3).'),
 ('min_gpa', '2.00', 'Minimum GPA prior to and during internship enrolment (Guidebook s4.1 d).'),
 ('pass_mark', '50', 'Pass mark in percent for each module (Guidebook s4.9).'),
 ('adverse_d2_threshold', '40', 'A Form D2 score below this percentage is treated as an adverse evaluation (assumption: the guidebook does not define "adverse").'),
 ('required_practical_weeks', '12', 'Number of practical weeks that must be completed (Guidebook s4.9).'),
 ('min_days_per_completed_week', '3', 'Minimum logged working days for a practical week to count as completed.'),
 ('missing_log_alert_days', '3', 'Notify the student and mentor when this many working days in a row have no log entry.'),
 ('working_days', '1,2,3,4,5', 'Working days of the week (1 = Monday ... 7 = Sunday). One log entry is expected per working day.'),
 ('max_upload_mb', '5', 'Largest file size accepted for ordinary uploads (letters, stamped forms, sketches).'),
 ('report_max_upload_mb', '10', 'Largest file size accepted for the internship report (PDF or DOCX).'),
 ('lockout_threshold', '5', 'Failed sign-in attempts before an account is locked.'),
 ('lockout_minutes', '15', 'How long a locked account stays locked.'),
 ('grade_bands', 'A:80,B+:75,B:70,C+:65,C:60,D+:55,D:50,F:0', 'Letter grade bands (assumption; replace with the Registrar''s official scale).'),
 ('office_contact', 'LEAP Office, Limkokwing University, Hill Station Campus, Freetown | leap@limkokwing.edu.sl', 'Printed in the footer of generated PDFs.');
