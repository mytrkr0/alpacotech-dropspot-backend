# Alpacotech Dropspot Frontend

A modern, responsive frontend application built with Next.js 14+ (App Router) and shadcn/ui components for the Alpacotech Dropspot backend API.

## Features

- **Authentication**: User registration and login with JWT token management
- **Drops Management**: View active drops, join/leave waitlists, and claim drops
- **Real-time Updates**: Dynamic UI updates based on drop status and claim windows
- **Modern UI**: Built with shadcn/ui components and Tailwind CSS
- **Type Safety**: Full TypeScript implementation with Zod validation

## Tech Stack

- **Framework**: Next.js 14+ with App Router
- **UI Library**: shadcn/ui (Radix UI primitives)
- **Styling**: Tailwind CSS
- **State Management**: React Context API
- **HTTP Client**: Axios
- **Form Handling**: React Hook Form with Zod validation
- **TypeScript**: Full type safety

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Backend API running (default: http://localhost:8082/v1)

### Installation

1. Install dependencies:

```bash
npm install
```

2. Create a `.env.local` file in the root directory:

```bash
NEXT_PUBLIC_API_URL=http://localhost:8082/v1
```

3. Run the development server:

```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
app/
├── (auth)/
│   ├── signin/
│   │   └── page.tsx
│   └── signup/
│       └── page.tsx
├── (dashboard)/
│   ├── drops/
│   │   ├── page.tsx          # List all drops
│   │   └── [id]/
│   │       └── page.tsx        # Drop detail & actions
│   └── layout.tsx
├── layout.tsx
└── page.tsx                  # Home/landing page

lib/
├── api/
│   ├── client.ts             # Axios instance with interceptors
│   ├── auth.ts               # Auth API calls
│   └── drops.ts              # Drops API calls
├── hooks/
│   └── use-auth.ts           # Auth hook
├── utils/
│   └── constants.ts          # API endpoints, etc.
└── types/
    ├── auth.ts               # Auth types
    └── drops.ts              # Drop types

components/
└── ui/                       # shadcn components
    ├── button.tsx
    ├── card.tsx
    ├── input.tsx
    ├── form.tsx
    ├── dialog.tsx
    └── ...
```

## User Flow

1. **User Registration/Login**: User signs up with email or signs in
2. **Drops List**: Active drops are displayed in a list
3. **Join/Leave Waitlist**: User can join or leave a drop's waitlist
4. **Claim Window**: When the claim time arrives, the claim button becomes available
5. **Claim Code**: After successful claim, a one-time claim code is generated and displayed to the user

## Environment Variables

- `NEXT_PUBLIC_API_URL`: Base URL for the backend API (default: http://localhost:8082/v1)

## Available Scripts

- `npm run dev`: Start development server
- `npm run build`: Build for production
- `npm run start`: Start production server
- `npm run lint`: Run ESLint

## Key Features

### Authentication
- JWT token stored in localStorage
- Automatic token refresh handling
- Protected routes with redirect to signin

### Drops Management
- View all active drops
- Join/leave waitlist functionality
- Claim drops when claim window opens
- Display one-time claim codes

### UI/UX
- Responsive design for mobile and desktop
- Loading states and error handling
- Toast notifications for user feedback
- Form validation with helpful error messages

## Development

The application uses:
- **shadcn/ui** for UI components (installed via `npx shadcn@latest add`)
- **Sonner** for toast notifications
- **date-fns** for date formatting
- **jwt-decode** for JWT token decoding

## License

MIT
