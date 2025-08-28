# AI Resume Builder MVP V1 - Database Schema Design

## Overview

This document outlines the database schema for the AI Resume Builder MVP V1, designed to be implemented in Supabase (PostgreSQL). The schema supports user management, resume creation, template handling, and job processing while maintaining data integrity and security through proper relationships and constraints.

## Schema Overview

```mermaid
erDiagram
    users ||--o{ user_profiles : has
    users ||--o{ resumes : creates
    users ||--o{ user_sessions : has
    users ||--o{ user_preferences : has
    
    resumes ||--o{ resume_versions : has
    resumes ||--o{ resume_sections : contains
    resumes ||--o{ generated_files : produces
    
    resume_versions ||--o{ version_changes : contains
    
    resume_sections ||--o{ section_content : contains
    
    templates ||--o{ template_assets : includes
    templates ||--o{ template_styles : defines
    templates ||--o{ template_sections : defines
    
    template_sections ||--o{ section_templates : defines
    
    jobs ||--o{ job_attempts : has
    
    notifications ||--o{ user_notifications : receives
    
    users {
        uuid id PK
        text email UK
        text google_id UK
        text display_name
        text avatar_url
        timestamp created_at
        timestamp updated_at
        boolean is_active
    }
    
    user_profiles {
        uuid id PK
        uuid user_id FK
        text first_name
        text last_name
        text phone
        text location
        text bio
        jsonb social_links
        timestamp created_at
        timestamp updated_at
    }
    
    user_sessions {
        uuid id PK
        uuid user_id FK
        text session_token UK
        timestamp expires_at
        timestamp created_at
        boolean is_active
    }
    
    user_preferences {
        uuid id PK
        uuid user_id FK
        jsonb theme_settings
        jsonb notification_settings
        jsonb export_settings
        timestamp created_at
        timestamp updated_at
    }
    
    resumes {
        uuid id PK
        uuid user_id FK
        text title
        text description
        uuid template_id FK
        jsonb metadata
        timestamp created_at
        timestamp updated_at
        boolean is_active
    }
    
    resume_versions {
        uuid id PK
        uuid resume_id FK
        integer version_number
        jsonb content
        text change_description
        timestamp created_at
        uuid created_by FK
    }
    
    version_changes {
        uuid id PK
        uuid version_id FK
        text field_name
        jsonb old_value
        jsonb new_value
        timestamp changed_at
    }
    
    resume_sections {
        uuid id PK
        uuid resume_id FK
        text section_type
        text section_title
        integer display_order
        boolean is_visible
        jsonb section_settings
        timestamp created_at
        timestamp updated_at
    }
    
    section_content {
        uuid id PK
        uuid section_id FK
        jsonb content_data
        text content_type
        integer display_order
        timestamp created_at
        timestamp updated_at
    }
    
    templates {
        uuid id PK
        text name
        text description
        text category
        text preview_url
        boolean is_active
        boolean is_premium
        jsonb template_config
        timestamp created_at
        timestamp updated_at
    }
    
    template_assets {
        uuid id PK
        uuid template_id FK
        text asset_name
        text asset_type
        text asset_url
        text storage_path
        integer file_size
        timestamp created_at
        timestamp updated_at
    }
    
    template_styles {
        uuid id PK
        uuid template_id FK
        text style_name
        text style_type
        jsonb style_properties
        boolean is_default
        timestamp created_at
        timestamp updated_at
    }
    
    template_sections {
        uuid id PK
        uuid template_id FK
        text section_type
        text section_name
        jsonb section_config
        boolean is_required
        integer display_order
        timestamp created_at
        timestamp updated_at
    }
    
    section_templates {
        uuid id PK
        uuid template_section_id FK
        text template_name
        text template_html
        text template_css
        jsonb template_variables
        boolean is_default
        timestamp created_at
        timestamp updated_at
    }
    
    generated_files {
        uuid id PK
        uuid resume_id FK
        uuid version_id FK
        text file_name
        text file_type
        text file_url
        text storage_path
        integer file_size
        text generation_status
        jsonb generation_metadata
        timestamp created_at
        timestamp expires_at
    }
    
    jobs {
        uuid id PK
        text job_type
        text job_status
        jsonb job_data
        jsonb job_result
        text error_message
        integer retry_count
        timestamp scheduled_at
        timestamp started_at
        timestamp completed_at
        timestamp created_at
        timestamp updated_at
    }
    
    job_attempts {
        uuid id PK
        uuid job_id FK
        integer attempt_number
        text attempt_status
        text error_message
        jsonb attempt_data
        timestamp started_at
        timestamp completed_at
    }
    
    notifications {
        uuid id PK
        text notification_type
        text title
        text message
        jsonb metadata
        timestamp created_at
        timestamp expires_at
    }
    
    user_notifications {
        uuid id PK
        uuid user_id FK
        uuid notification_id FK
        boolean is_read
        boolean is_delivered
        timestamp read_at
        timestamp delivered_at
        timestamp created_at
    }
```

## Table Definitions

### 1. Users Table

Stores core user authentication data.

```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE NOT NULL,
    google_id TEXT UNIQUE,
    display_name TEXT,
    avatar_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    is_active BOOLEAN DEFAULT true
);

-- Add indexes for performance
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_google_id ON users(google_id);
CREATE INDEX idx_users_created_at ON users(created_at);
```

### 2. User Profiles Table

Extended user information and profile data.

```sql
CREATE TABLE user_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    first_name TEXT,
    last_name TEXT,
    phone TEXT,
    location TEXT,
    bio TEXT,
    social_links JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX idx_user_profiles_user_id ON user_profiles(user_id);
CREATE UNIQUE INDEX idx_user_profiles_user_id_unique ON user_profiles(user_id);
```

### 3. User Sessions Table

Manages user sessions for authentication.

```sql
CREATE TABLE user_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_token TEXT UNIQUE NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    is_active BOOLEAN DEFAULT true
);

-- Add indexes for performance
CREATE INDEX idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX idx_user_sessions_session_token ON user_sessions(session_token);
CREATE INDEX idx_user_sessions_expires_at ON user_sessions(expires_at);
```

### 4. User Preferences Table

Stores user preferences and settings.

```sql
CREATE TABLE user_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    theme_settings JSONB DEFAULT '{}',
    notification_settings JSONB DEFAULT '{}',
    export_settings JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX idx_user_preferences_user_id ON user_preferences(user_id);
CREATE UNIQUE INDEX idx_user_preferences_user_id_unique ON user_preferences(user_id);
```

### 5. Resumes Table

Core resume data and metadata.

```sql
CREATE TABLE resumes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    template_id UUID REFERENCES templates(id),
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    is_active BOOLEAN DEFAULT true
);

-- Add indexes for performance
CREATE INDEX idx_resumes_user_id ON resumes(user_id);
CREATE INDEX idx_resumes_template_id ON resumes(template_id);
CREATE INDEX idx_resumes_created_at ON resumes(created_at);
CREATE INDEX idx_resumes_is_active ON resumes(is_active);
```

### 6. Resume Versions Table

Tracks version history of resumes.

```sql
CREATE TABLE resume_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    resume_id UUID NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL,
    content JSONB NOT NULL,
    change_description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES users(id)
);

-- Add indexes for performance
CREATE INDEX idx_resume_versions_resume_id ON resume_versions(resume_id);
CREATE INDEX idx_resume_versions_version_number ON resume_versions(resume_id, version_number);
CREATE UNIQUE INDEX idx_resume_versions_resume_version_unique ON resume_versions(resume_id, version_number);
```

### 7. Version Changes Table

Detailed change tracking for resume versions.

```sql
CREATE TABLE version_changes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    version_id UUID NOT NULL REFERENCES resume_versions(id) ON DELETE CASCADE,
    field_name TEXT NOT NULL,
    old_value JSONB,
    new_value JSONB,
    changed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX idx_version_changes_version_id ON version_changes(version_id);
CREATE INDEX idx_version_changes_field_name ON version_changes(field_name);
```

### 8. Resume Sections Table

Defines sections within a resume.

```sql
CREATE TABLE resume_sections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    resume_id UUID NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,
    section_type TEXT NOT NULL,
    section_title TEXT NOT NULL,
    display_order INTEGER DEFAULT 0,
    is_visible BOOLEAN DEFAULT true,
    section_settings JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX idx_resume_sections_resume_id ON resume_sections(resume_id);
CREATE INDEX idx_resume_sections_section_type ON resume_sections(section_type);
CREATE INDEX idx_resume_sections_display_order ON resume_sections(resume_id, display_order);
```

### 9. Section Content Table

Stores content for each resume section.

```sql
CREATE TABLE section_content (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    section_id UUID NOT NULL REFERENCES resume_sections(id) ON DELETE CASCADE,
    content_data JSONB NOT NULL,
    content_type TEXT NOT NULL,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX idx_section_content_section_id ON section_content(section_id);
CREATE INDEX idx_section_content_content_type ON section_content(content_type);
CREATE INDEX idx_section_content_display_order ON section_content(section_id, display_order);
```

### 10. Templates Table

Stores resume template definitions.

```sql
CREATE TABLE templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    description TEXT,
    category TEXT NOT NULL,
    preview_url TEXT,
    is_active BOOLEAN DEFAULT true,
    is_premium BOOLEAN DEFAULT false,
    template_config JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX idx_templates_category ON templates(category);
CREATE INDEX idx_templates_is_active ON templates(is_active);
CREATE INDEX idx_templates_is_premium ON templates(is_premium);
CREATE INDEX idx_templates_created_at ON templates(created_at);
```

### 11. Template Assets Table

Stores assets associated with templates (images, fonts, etc.).

```sql
CREATE TABLE template_assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    template_id UUID NOT NULL REFERENCES templates(id) ON DELETE CASCADE,
    asset_name TEXT NOT NULL,
    asset_type TEXT NOT NULL,
    asset_url TEXT NOT NULL,
    storage_path TEXT NOT NULL,
    file_size INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX idx_template_assets_template_id ON template_assets(template_id);
CREATE INDEX idx_template_assets_asset_type ON template_assets(asset_type);
```

### 12. Template Styles Table

Defines styling options for templates.

```sql
CREATE TABLE template_styles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    template_id UUID NOT NULL REFERENCES templates(id) ON DELETE CASCADE,
    style_name TEXT NOT NULL,
    style_type TEXT NOT NULL,
    style_properties JSONB NOT NULL,
    is_default BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX idx_template_styles_template_id ON template_styles(template_id);
CREATE INDEX idx_template_styles_style_type ON template_styles(style_type);
CREATE INDEX idx_template_styles_is_default ON template_styles(template_id, is_default);
```

### 13. Template Sections Table

Defines section configurations for templates.

```sql
CREATE TABLE template_sections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    template_id UUID NOT NULL REFERENCES templates(id) ON DELETE CASCADE,
    section_type TEXT NOT NULL,
    section_name TEXT NOT NULL,
    section_config JSONB DEFAULT '{}',
    is_required BOOLEAN DEFAULT false,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX idx_template_sections_template_id ON template_sections(template_id);
CREATE INDEX idx_template_sections_section_type ON template_sections(section_type);
CREATE INDEX idx_template_sections_display_order ON template_sections(template_id, display_order);
```

### 14. Section Templates Table

Stores HTML/CSS templates for sections.

```sql
CREATE TABLE section_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    template_section_id UUID NOT NULL REFERENCES template_sections(id) ON DELETE CASCADE,
    template_name TEXT NOT NULL,
    template_html TEXT NOT NULL,
    template_css TEXT,
    template_variables JSONB DEFAULT '{}',
    is_default BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX idx_section_templates_template_section_id ON section_templates(template_section_id);
CREATE INDEX idx_section_templates_is_default ON section_templates(template_section_id, is_default);
```

### 15. Generated Files Table

Tracks generated resume files (PDFs, etc.).

```sql
CREATE TABLE generated_files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    resume_id UUID NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,
    version_id UUID REFERENCES resume_versions(id),
    file_name TEXT NOT NULL,
    file_type TEXT NOT NULL,
    file_url TEXT NOT NULL,
    storage_path TEXT NOT NULL,
    file_size INTEGER,
    generation_status TEXT NOT NULL,
    generation_metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE
);

-- Add indexes for performance
CREATE INDEX idx_generated_files_resume_id ON generated_files(resume_id);
CREATE INDEX idx_generated_files_version_id ON generated_files(version_id);
CREATE INDEX idx_generated_files_file_type ON generated_files(file_type);
CREATE INDEX idx_generated_files_generation_status ON generated_files(generation_status);
CREATE INDEX idx_generated_files_created_at ON generated_files(created_at);
CREATE INDEX idx_generated_files_expires_at ON generated_files(expires_at);
```

### 16. Jobs Table

Manages background jobs and their status.

```sql
CREATE TABLE jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_type TEXT NOT NULL,
    job_status TEXT NOT NULL,
    job_data JSONB NOT NULL,
    job_result JSONB,
    error_message TEXT,
    retry_count INTEGER DEFAULT 0,
    scheduled_at TIMESTAMP WITH TIME ZONE,
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX idx_jobs_job_type ON jobs(job_type);
CREATE INDEX idx_jobs_job_status ON jobs(job_status);
CREATE INDEX idx_jobs_scheduled_at ON jobs(scheduled_at);
CREATE INDEX idx_jobs_created_at ON jobs(created_at);
CREATE INDEX idx_jobs_retry_count ON jobs(retry_count);
```

### 17. Job Attempts Table

Tracks individual job attempts for retry logic.

```sql
CREATE TABLE job_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    attempt_number INTEGER NOT NULL,
    attempt_status TEXT NOT NULL,
    error_message TEXT,
    attempt_data JSONB,
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE
);

-- Add indexes for performance
CREATE INDEX idx_job_attempts_job_id ON job_attempts(job_id);
CREATE INDEX idx_job_attempts_attempt_number ON job_attempts(job_id, attempt_number);
CREATE INDEX idx_job_attempts_attempt_status ON job_attempts(attempt_status);
```

### 18. Notifications Table

Stores system notification templates.

```sql
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    notification_type TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE
);

-- Add indexes for performance
CREATE INDEX idx_notifications_notification_type ON notifications(notification_type);
CREATE INDEX idx_notifications_created_at ON notifications(created_at);
CREATE INDEX idx_notifications_expires_at ON notifications(expires_at);
```

### 19. User Notifications Table

Tracks user-specific notifications.

```sql
CREATE TABLE user_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    notification_id UUID NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
    is_read BOOLEAN DEFAULT false,
    is_delivered BOOLEAN DEFAULT false,
    read_at TIMESTAMP WITH TIME ZONE,
    delivered_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX idx_user_notifications_user_id ON user_notifications(user_id);
CREATE INDEX idx_user_notifications_notification_id ON user_notifications(notification_id);
CREATE INDEX idx_user_notifications_is_read ON user_notifications(is_read);
CREATE INDEX idx_user_notifications_is_delivered ON user_notifications(is_delivered);
CREATE INDEX idx_user_notifications_created_at ON user_notifications(created_at);
```

## Row Level Security (RLS) Policies

Supabase provides Row Level Security to ensure users can only access their own data. Here are the essential RLS policies:

### Users Table Policies

```sql
-- Enable RLS on users table
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- Users can view their own profile
CREATE POLICY "Users can view own profile" ON users
    FOR SELECT USING (auth.uid() = id);

-- Users can update their own profile
CREATE POLICY "Users can update own profile" ON users
    FOR UPDATE USING (auth.uid() = id);
```

### Resumes Table Policies

```sql
-- Enable RLS on resumes table
ALTER TABLE resumes ENABLE ROW LEVEL SECURITY;

-- Users can view their own resumes
CREATE POLICY "Users can view own resumes" ON resumes
    FOR SELECT USING (auth.uid() = user_id);

-- Users can create their own resumes
CREATE POLICY "Users can create own resumes" ON resumes
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Users can update their own resumes
CREATE POLICY "Users can update own resumes" ON resumes
    FOR UPDATE USING (auth.uid() = user_id);

-- Users can delete their own resumes
CREATE POLICY "Users can delete own resumes" ON resumes
    FOR DELETE USING (auth.uid() = user_id);
```

### Generated Files Table Policies

```sql
-- Enable RLS on generated_files table
ALTER TABLE generated_files ENABLE ROW LEVEL SECURITY;

-- Users can view their own generated files
CREATE POLICY "Users can view own generated files" ON generated_files
    FOR SELECT USING (auth.uid() = (SELECT user_id FROM resumes WHERE id = generated_files.resume_id));

-- Users can create their own generated files
CREATE POLICY "Users can create own generated files" ON generated_files
    FOR INSERT WITH CHECK (auth.uid() = (SELECT user_id FROM resumes WHERE id = generated_files.resume_id));
```

### Templates Table Policies

```sql
-- Enable RLS on templates table
ALTER TABLE templates ENABLE ROW LEVEL SECURITY;

-- Everyone can view active templates
CREATE POLICY "Everyone can view active templates" ON templates
    FOR SELECT USING (is_active = true);
```

## Triggers and Functions

### Updated At Trigger

```sql
-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply trigger to tables with updated_at column
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_profiles_updated_at BEFORE UPDATE ON user_profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_preferences_updated_at BEFORE UPDATE ON user_preferences
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_resumes_updated_at BEFORE UPDATE ON resumes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_resume_sections_updated_at BEFORE UPDATE ON resume_sections
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_section_content_updated_at BEFORE UPDATE ON section_content
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_templates_updated_at BEFORE UPDATE ON templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_template_assets_updated_at BEFORE UPDATE ON template_assets
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_template_styles_updated_at BEFORE UPDATE ON template_styles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_template_sections_updated_at BEFORE UPDATE ON template_sections
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_section_templates_updated_at BEFORE UPDATE ON section_templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_jobs_updated_at BEFORE UPDATE ON jobs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

### Resume Version Number Trigger

```sql
-- Create function to auto-increment version number
CREATE OR REPLACE FUNCTION increment_resume_version()
RETURNS TRIGGER AS $$
DECLARE
    max_version INTEGER;
BEGIN
    SELECT COALESCE(MAX(version_number), 0) INTO max_version
    FROM resume_versions
    WHERE resume_id = NEW.resume_id;
    
    NEW.version_number = max_version + 1;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply trigger to resume_versions table
CREATE TRIGGER increment_resume_version_number BEFORE INSERT ON resume_versions
    FOR EACH ROW EXECUTE FUNCTION increment_resume_version();
```

### Session Cleanup Trigger

```sql
-- Create function to clean up expired sessions
CREATE OR REPLACE FUNCTION cleanup_expired_sessions()
RETURNS VOID AS $$
BEGIN
    UPDATE user_sessions
    SET is_active = false
    WHERE expires_at < NOW() AND is_active = true;
END;
$$ language 'plpgsql';
```

### Generated Files Cleanup Trigger

```sql
-- Create function to clean up expired generated files
CREATE OR REPLACE FUNCTION cleanup_expired_generated_files()
RETURNS VOID AS $$
BEGIN
    DELETE FROM generated_files
    WHERE expires_at < NOW();
END;
$$ language 'plpgsql';
```

## Data Types and Constraints

### Common Data Types

- **UUID**: Unique identifiers for primary keys
- **TEXT**: Variable-length character strings
- **INTEGER**: Whole numbers
- **BOOLEAN**: True/false values
- **JSONB**: Binary JSON data for flexible schema
- **TIMESTAMP WITH TIME ZONE**: Date and time with timezone information

### Constraints

- **PRIMARY KEY**: Unique identifier for each row
- **FOREIGN KEY**: References to other tables
- **UNIQUE**: Ensures column values are unique
- **NOT NULL**: Requires column to have a value
- **DEFAULT**: Sets default value for column

### JSONB Schema Examples

#### User Preferences JSONB Schema
```json
{
  "theme": {
    "primary_color": "#3b82f6",
    "secondary_color": "#64748b",
    "font_family": "Inter",
    "font_size": 16
  },
  "notifications": {
    "email": true,
    "push": true,
    "resume_generation": true,
    "marketing": false
  },
  "export": {
    "default_format": "pdf",
    "default_quality": "high",
    "include_metadata": true
  }
}
```

#### Resume Content JSONB Schema
```json
{
  "personal_info": {
    "name": "John Doe",
    "email": "john@example.com",
    "phone": "+1-555-0123",
    "location": "New York, NY",
    "website": "https://johndoe.com",
    "linkedin": "https://linkedin.com/in/johndoe"
  },
  "sections": [
    {
      "type": "experience",
      "title": "Work Experience",
      "items": [
        {
          "company": "Tech Corp",
          "position": "Software Engineer",
          "start_date": "2020-01-01",
          "end_date": "2023-01-01",
          "description": "Developed web applications",
          "achievements": [
            "Improved performance by 40%",
            "Led team of 5 developers"
          ]
        }
      ]
    }
  ]
}
```

#### Template Configuration JSONB Schema
```json
{
  "layout": {
    "page_size": "A4",
    "margins": {
      "top": "20mm",
      "right": "20mm",
      "bottom": "20mm",
      "left": "20mm"
    },
    "columns": 1,
    "spacing": "1.2"
  },
  "typography": {
    "font_family": "Inter",
    "font_size": {
      "heading": "24px",
      "subheading": "18px",
      "body": "14px"
    },
    "line_height": 1.5,
    "colors": {
      "primary": "#1f2937",
      "secondary": "#6b7280",
      "accent": "#3b82f6"
    }
  },
  "sections": {
    "header": {
      "visible": true,
      "position": "top",
      "style": "centered"
    },
    "experience": {
      "visible": true,
      "position": "main",
      "style": "chronological"
    }
  }
}
```

This comprehensive database schema provides a solid foundation for the AI Resume Builder MVP V1, ensuring data integrity, security, and scalability while supporting all the required functionality.