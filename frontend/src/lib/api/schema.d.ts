// Generated from docs/api/openapi.json by `npm run api:types`.
// Do not edit: change the backend DTOs, export the spec, then regenerate.
// Source of truth: docs/ai/skills/travel-platform/references/api-contract.md §4.

export interface paths {
    "/api/auth/verify-email": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * ACC-02 Verify an email
         * @description Single-use link, valid for 24 hours. Does not log in or change existing sessions.
         */
        get: operations["AuthController_verifyEmail"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/resend-verification": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * ACC-02 Resend email verification
         * @description Replaces earlier links. Always 204 for a valid email, including unknown and already verified accounts.
         */
        post: operations["AuthController_resendVerification"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/register": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * ACC-01 Register a guest account
         * @description Always creates a registered user: admins are seeded and moderators are created by an admin, never self-registered (ACC-18). The backend validates every field and answers 400 VALIDATION_FAILED with one message per invalid field in details (GEN-02, GEN-13). Passwords are stored only as salted hashes (GEN-13).
         */
        post: operations["AuthController_register"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * ACC-04, ACC-05 Log in
         * @description Sets the httpOnly access_token and refresh_token cookies (ACC-19); tokens are never in the body. Swagger UI keeps the cookie for later calls. Five wrong passwords in a row lock the account for 15 minutes (ACC-05); a successful login resets the count. Admin accounts are seeded, not self-registered (ACC-18).
         */
        post: operations["AuthController_login"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/refresh": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * ACC-06 Refresh the access token
         * @description Uses the httpOnly refresh_token cookie and sets a new access_token cookie (ACC-19). The refresh token is not rotated. A dead session clears both cookies.
         */
        post: operations["AuthController_refresh"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * ACC-06 Log out
         * @description Idempotently deletes this device's session using its access cookie or, if that cannot authenticate, its refresh cookie. Clears both cookies even when credentials are missing or expired.
         */
        post: operations["AuthController_logout"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** ACC-19 Current user */
        get: operations["AuthController_me"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/change-password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * ACC-08 Change password
         * @description Also the forced change after a temporary password (ACC-07a): clears mustChangePassword. Revokes every session and clears both authentication cookies; log in again with the new password.
         */
        patch: operations["AuthController_changePassword"];
        trace?: never;
    };
    "/api/auth/forgot-password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * ACC-07 Request a password reset link (bonus)
         * @description Accepts the request without waiting for account lookup, token persistence or email delivery. Active accounts receive a single-use link valid for 30 minutes; a newer request replaces the older link. Always 204 for a valid email. In-process failures are logged privately; delivery is not guaranteed and users can request again. Email uses the GEN-01-B SMTP settings (the test inbox outside production); when SMTP is disabled, nothing is sent.
         */
        post: operations["AuthController_forgotPassword"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/reset-password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * ACC-07 Set a new password from a reset link (bonus)
         * @description Uses the token from the emailed link. Stores the new password, clears a forced change and a lockout, revokes every session and clears both authentication cookies; log in again with the new password.
         */
        post: operations["AuthController_resetPassword"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/users/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** ACC-09 View my profile */
        get: operations["UsersController_get"];
        put?: never;
        post?: never;
        /**
         * ACC-12 Deactivate my account
         * @description Needs the body { "confirm": true }. Sets the account to deactivated, deletes all of its sessions, clears both authentication cookies and emits user.deactivated (posts and public itineraries are hidden). The account can no longer log in.
         */
        delete: operations["UsersController_deactivate"];
        options?: never;
        head?: never;
        /**
         * ACC-09 Edit my name, phone and preferred currency
         * @description Send only the fields to change. All must pass validation, or nothing is saved.
         */
        patch: operations["UsersController_update"];
        trace?: never;
    };
    "/api/notifications": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** GEN-01 List my notifications, newest first */
        get: operations["NotificationsController_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/notifications/unread-count": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** GEN-01 Count my unread notifications */
        get: operations["NotificationsController_unreadCount"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/notifications/read-all": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** GEN-01 Mark all my notifications as read */
        patch: operations["NotificationsController_readAll"];
        trace?: never;
    };
    "/api/notifications/{id}/read": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** GEN-01 Mark one of my notifications as read */
        patch: operations["NotificationsController_markRead"];
        trace?: never;
    };
    "/api/health": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthController_check"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/countries": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** GEN-12 Countries, by name */
        get: operations["ReferenceDataController_countries"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/cities": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** GEN-12 Cities, by name, optionally of one country */
        get: operations["ReferenceDataController_cities"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/airports": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** FLT-02 Airports, by IATA code; q matches the code or the name */
        get: operations["ReferenceDataController_airports"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/currencies": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** GEN-12 Supported currencies, by code */
        get: operations["ReferenceDataController_currencies"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/attractions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** GEN-12 Attractions, by name, optionally of one city */
        get: operations["ReferenceDataController_attractions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/flights/search": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * FLT-11, FLT-12, FLT-15 Search bookable flights
         * @description Only scheduled flights are returned; cancelled and departed flights are never searchable or bookable (FLT-30).
         */
        get: operations["FlightsController_search"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/flights/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * FLT-17 Get flight details
         * @description Includes the flight status: scheduled, cancelled or departed (FLT-30). Only a scheduled flight can be booked.
         */
        get: operations["FlightsController_getDetails"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** FLT-05 Edit a scheduled flight */
        patch: operations["FlightsController_updateFlight"];
        trace?: never;
    };
    "/api/flights": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** FLT-03 Create a flight using airport-local times */
        post: operations["FlightsController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/flights/{id}/cabins": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** FLT-04 Add a cabin to an assigned flight */
        post: operations["FlightsController_addCabin"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/flights/{id}/cabins/{cabinId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** FLT-05 Edit cabin price and seat capacity */
        patch: operations["FlightsController_updateCabin"];
        trace?: never;
    };
    "/api/flights/{id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** FLT-06 Cancel a scheduled flight */
        post: operations["FlightsController_cancel"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/airlines/{id}/flights": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** FLT-03 List flights for the assigned airline */
        get: operations["FlightsController_listAirlineFlights"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/airlines": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** FLT-01 Admin creates an airline profile */
        post: operations["AirlinesController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/airlines/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** FLT-01 Get an airline profile */
        get: operations["AirlinesController_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** FLT-01 Airline moderator edits their profile */
        patch: operations["AirlinesController_update"];
        trace?: never;
    };
    "/api/airlines/{id}/baggage-policy": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** FLT-08 Set the assigned airline baggage policy */
        put: operations["AirlinesController_updateBaggagePolicy"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/airlines/{id}/cancellation-policy": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** FLT-09 Set the assigned airline cancellation tiers */
        put: operations["AirlinesController_updateCancellationPolicy"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/airlines/{id}/logo": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** FLT-01 Airline moderator uploads their logo */
        post: operations["AirlinesController_updateLogo"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/flights/{id}/seats": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * FLT-28 Show the seat map of a flight
         * @description Every cabin’s seats, numbered row by row from 1A, with whether each is free. Numbers restart in every cabin.
         */
        get: operations["SeatSelectionController_getSeatMap"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/flight-bookings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * FLT-25 List my flight bookings: upcoming, pending, past or cancelled
         * @description upcoming: confirmed, first flight not departed yet (soonest first). pending (BE-02): unpaid holds not ended yet, with holdExpiresAt (soonest ending first). past: completed, or confirmed whose first flight has departed (most recent first). cancelled: cancelled (most recent first). Expired bookings are in no group.
         */
        get: operations["FlightBookingsController_listMine"];
        put?: never;
        /**
         * FLT-19 Price a flight booking and show its summary (FLT-21)
         * @description Validates the passengers and baggage against the selected flights and returns the summary. Nothing is saved; POST /flight-bookings/hold reserves the seats. All prices are in the single platform currency, USD (PAY-04).
         */
        post: operations["FlightBookingsController_quote"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/flight-bookings/hold": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * FLT-22 Hold the seats for 10 minutes as a pending booking
         * @description Same body and checks as POST /flight-bookings. Holds the seats of every segment and saves a pending_payment booking in one transaction. Unpaid holds expire after 10 minutes and their seats are released.
         */
        post: operations["FlightBookingsController_hold"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/flight-bookings/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * FLT-25 Show the full details of my flight booking
         * @description Only the owner can see a booking, in any status; anyone else gets 404 (ACC-11). The status shows the booking lifecycle: pending_payment, confirmed, cancelled, expired or completed (GEN-11).
         */
        get: operations["FlightBookingsController_getMine"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/flight-bookings/{id}/e-ticket": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * FLT-23 Download the e-ticket (PDF) of my confirmed booking
         * @description Reference, passengers and every flight with its local departure and arrival times (GEN-06).
         */
        get: operations["FlightBookingsController_eTicket"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/flight-bookings/{id}/refund-preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * FLT-26 Preview the refund for cancelling my flight booking
         * @description Uses the booking’s snapshot of the airline’s cancellation tiers and the full days until the outbound departure. Nothing is changed.
         */
        get: operations["FlightBookingsController_refundPreview"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/flight-bookings/{id}/change-preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * FLT-27 Preview changing one flight of my booking
         * @description Prices the booking with the new flight (same route, same cabin class) against what was paid. A positive difference is paid by card, a negative one refunded in full. Nothing is changed.
         */
        get: operations["FlightBookingsController_changePreview"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/flight-bookings/{id}/change-flight": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * FLT-27 Change one flight of my booking
         * @description Moves one direction to another flight on the same route, in the same cabin class, and moves the seats. A lower fare is refunded in full; the same fare moves no money. A higher fare waits for payment: the new seats are held for 10 minutes (applied: false) and the change applies once the difference is paid with POST /api/payments and the changeId. The body accepts the new flight’s policies (acceptPolicies: true). A booking can be changed once.
         */
        patch: operations["FlightBookingsController_changeFlight"];
        trace?: never;
    };
    "/api/flight-bookings/{id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * FLT-26 Cancel my confirmed flight booking before departure
         * @description After viewing the refund preview, confirm with an empty body. The refund is recalculated at this moment. The status change and the seats returning to inventory happen in one transaction; a positive refund is then requested (PAY-03) and the user is notified.
         */
        post: operations["FlightBookingsController_cancel"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/flights/{id}/bookings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** FLT-29 View bookings and remaining seats for a flight */
        get: operations["FlightModeratorBookingsController_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/flights/{id}/passengers/export": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** FLT-29 Export a flight passenger list as CSV */
        get: operations["FlightModeratorBookingsController_exportPassengers"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/flight-bookings/{id}/seats": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** FLT-28 Show the seats chosen on my flight booking */
        get: operations["FlightSeatSelectionController_getBookingSeats"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/flight-bookings/{id}/seat": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * FLT-28 Choose, change or release a passenger’s seat
         * @description Only on an unexpired pending or confirmed booking of a scheduled flight before departure. Infants take no seat. `seatNumber: null` releases the seat. Returns all seats of the booking.
         */
        patch: operations["FlightSeatSelectionController_selectSeat"];
        trace?: never;
    };
    "/api/payments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * PAY-01 Start paying a pending booking with Stripe
         * @description Creates the booking's PaymentIntent (or returns the existing one) and answers with its client secret for Stripe Elements. Card details never reach the backend. The booking is confirmed only by Stripe's webhook. Every amount is charged in the single platform currency, USD (PAY-04).
         */
        post: operations["PaymentsController_start"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/payments/webhook": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * PAY-01 Stripe webhook (called by Stripe, not by the frontend)
         * @description Stripe calls this with a signed event. The signature is verified on the raw body; only then is the payment updated and the booking told. Repeated deliveries of one event are processed once.
         */
        post: operations["PaymentsController_webhook"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/payments/{id}/retry": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * PAY-01 Pay again after a failed attempt
         * @description Puts a failed payment back to pending and returns the same client secret, until the hold expires.
         */
        post: operations["PaymentsController_retry"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/payments/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** PAY-01 Get the status of one of your payments */
        get: operations["PaymentsController_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/bookings/{type}/{id}/policies": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * PAY-02 Show the policies of one of your bookings
         * @description The booking's policy snapshot (airline: cancellation tiers and baggage per segment; hotel: cancellation tiers and check-in/out times), and whether and when it was accepted. Works in any booking status.
         */
        get: operations["PoliciesController_getPolicies"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/bookings/{type}/{id}/accept-policies": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * PAY-02 Accept the policies of one of your bookings
         * @description Payment is blocked until this is called. The server stores the time of the acceptance; repeating the call returns the first acceptance unchanged. Refused once the booking is paid or its hold is over.
         */
        post: operations["PoliciesController_accept"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/refunds/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * PAY-03 Get the status of one of your refunds
         * @description Pending until Stripe confirms it; then Refunded or Failed.
         */
        get: operations["RefundsController_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/hotels/search": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * HTL-11 / HTL-12 Search available hotels with price and rating filters
         * @description Rooms must be active and free for the entire stay, excluding checkout. The requested number of rooms must cover all guests. Prices use the cheapest room that can join such a selection, not the total stay. Search does not hold inventory.
         */
        get: operations["HotelsController_search"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/hotels/{id}/rooms/available": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * HTL-15 List free rooms and total stay prices
         * @description Returns every qualifying room across pages, ordered by ID. The room must be active and free for every night, excluding checkout. Inactive hotels have no bookable rooms. This read does not hold rooms or lock prices.
         */
        get: operations["HotelsController_availableRooms"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/hotels/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * HTL-02 View a hotel profile, policies and rating summary
         * @description A null rating average means unrated, not zero stars. Read review text from GET /api/hotels/:id/reviews (HTL-24) and dated rooms from GET /api/hotels/:id/rooms/available (HTL-15).
         */
        get: operations["HotelsController_details"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** HTL-01 Edit the assigned hotel profile (hotel moderator only) */
        patch: operations["HotelsController_update"];
        trace?: never;
    };
    "/api/hotels/{id}/rooms/{roomId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** HTL-06 Delete a never-reserved room and its blocks */
        delete: operations["HotelsController_deleteRoom"];
        options?: never;
        head?: never;
        /**
         * HTL-05 Edit room beds, occupancy and nightly price · HTL-06 Deactivate the room (isActive: false)
         * @description Send numeric edits (HTL-05) or only `isActive: false` (HTL-06), not both. Beds and maximum occupancy may be reduced even when a future reservation has more guests. Existing reservations are not modified or invalidated; occupancy limits are checked when booking. Price changes do not affect existing reservation snapshots.
         */
        patch: operations["HotelsController_patchRoom"];
        trace?: never;
    };
    "/api/hotels/{id}/rooms/{roomId}/availability": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** HTL-04 Add an inclusive bookable date range */
        post: operations["HotelsController_addRoomAvailability"];
        delete?: never;
        options?: never;
        head?: never;
        /** HTL-05 Replace all bookable date ranges (SET_RANGES) · HTL-06 Block inclusive room dates (BLOCK) or remove a whole block (UNBLOCK) */
        patch: operations["HotelsController_patchRoomAvailability"];
        trace?: never;
    };
    "/api/hotels/{id}/rooms": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** HTL-03 List rooms of the assigned hotel */
        get: operations["HotelsController_listRooms"];
        put?: never;
        /** HTL-03 Add a room to the assigned hotel */
        post: operations["HotelsController_createRoom"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/hotels/{id}/policies": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** HTL-09 / HTL-10 Replace check-in/out times and cancellation tiers */
        put: operations["HotelsController_updatePolicies"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/hotels/{id}/photos": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** HTL-01 Upload a hotel photo (GEN-08) */
        post: operations["HotelsController_addPhoto"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/hotels/{id}/photos/{photoId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** HTL-01 Remove a hotel photo (GEN-08) */
        delete: operations["HotelsController_removePhoto"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/hotels": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** HTL-01 Create a hotel profile (admin only) */
        post: operations["HotelsController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/hotel-bookings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * HTL-20 List my hotel reservations grouped as upcoming, pending, past or cancelled
         * @description Returns the authenticated owner’s hotel reservations filtered by group (defaulting to upcoming), paginated with page and limit (default 10, max 50). upcoming: confirmed, check-out not passed (soonest check-in first). pending (BE-02): unpaid holds not ended yet, with holdExpiresAt (soonest ending first). past: completed, or confirmed whose check-out has passed (most recent first). cancelled: cancelled (most recent first). Expired reservations are in no group. Uses saved room/price/policy snapshots and current hotel display metadata.
         */
        get: operations["HotelBookingsController_listMine"];
        put?: never;
        /**
         * HTL-16 Hold one or more rooms for 10 minutes as a pending reservation (HTL-18)
         * @description Checks the dates, rooms and guests, prices the stay and, in one transaction, saves a pending_payment reservation and reserves every night of every room. All rooms are held or none. Unpaid holds expire after 10 minutes and their nights are released.
         */
        post: operations["HotelBookingsController_hold"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/hotel-bookings/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * HTL-20 View full details of one of my hotel reservations
         * @description Returns complete customer-facing details for a single reservation owned by the authenticated user, including room/price/policy snapshots and lifecycle timestamps. Unknown or another user’s reservations return 404 (ACC-11). The status shows the booking lifecycle: pending_payment, confirmed, cancelled, expired or completed (GEN-11). After a successful payment the reservation is confirmed with a reference and the user is notified (HTL-17).
         */
        get: operations["HotelBookingsController_getMineById"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/hotel-bookings/{id}/refund-preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * HTL-21 Preview the refund on the full reservation total
         * @description Uses the policy snapshot and full days until midnight UTC on check-in. Only the owner of a confirmed reservation before check-in may preview.
         */
        get: operations["HotelBookingsController_refundPreview"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/hotel-bookings/{id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * HTL-21 Cancel a confirmed reservation as a whole before check-in
         * @description After viewing the refund preview, confirm with an empty body. The refund is recalculated; all nights are released with cancellation in one transaction. Positive refunds go to PAY-03 after commit. Partial cancellation is unsupported.
         */
        post: operations["HotelBookingsController_cancel"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/hotels/{id}/reservations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** HTL-22 View reservations for the assigned hotel */
        get: operations["HotelModeratorController_listReservations"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/hotels/{id}/availability": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * HTL-08 View each room status over an inclusive date range
         * @description Pagination counts rooms. Pending holds are booked with a reservation ID but no reference until confirmation. Inactive rooms and dates outside bookable ranges are blocked with a reason.
         */
        get: operations["HotelModeratorController_availability"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/hotel-bookings/{id}/review": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** HTL-23 Submit a rating and optional review for a completed reservation */
        post: operations["HotelReviewsController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/reviews/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** HTL-23 Delete my hotel review */
        delete: operations["HotelReviewsController_delete"];
        options?: never;
        head?: never;
        /** HTL-23 Edit my hotel review */
        patch: operations["HotelReviewsController_update"];
        trace?: never;
    };
    "/api/hotels/{id}/reviews": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** HTL-24 List a hotel’s public reviews, newest first */
        get: operations["HotelReviewsController_listForHotel"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/reports": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** GEN-09 Report a post, comment, review, or itinerary */
        post: operations["ModerationController_createReport"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/itineraries": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** ITN-03 List my itineraries, most recently updated first */
        get: operations["ItinerariesController_listMine"];
        put?: never;
        /** ITN-01 Create an itinerary */
        post: operations["ItinerariesController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/itineraries/public/search": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** ITN-20, ITN-21 Search public itineraries (read-only) */
        get: operations["ItinerariesController_searchPublic"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/itineraries/public/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** ITN-21 View a public itinerary read-only */
        get: operations["ItinerariesController_getPublic"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/itineraries/{id}/budget-summary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** ITN-14/18 Budget summary in my preferred currency */
        get: operations["ItinerariesController_getBudgetSummary"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/itineraries/{id}/bookings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * ITN-27 Link a booked flight or hotel to an itinerary day
         * @description Snapshots the owned confirmed/completed booking total on one day. Flights feed intercity transport; hotels feed accommodation. Later booking changes do not rewrite the snapshot.
         */
        post: operations["ItinerariesController_linkBooking"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/itineraries/{id}/days/{dayId}/budgets": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** ITN-14 Add a budget entry to a day */
        post: operations["ItinerariesController_addBudgetEntry"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/itineraries/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * ITN-03 Open one of my itineraries
         * @description Private: only the owner can open it; another user gets 404 (ACC-11). Consecutive days in the same city are grouped with their day count and budget subtotal (ITN-09).
         */
        get: operations["ItinerariesController_getById"];
        put?: never;
        post?: never;
        /** ITN-01 Delete my itinerary */
        delete: operations["ItinerariesController_remove"];
        options?: never;
        head?: never;
        /** ITN-01, ITN-20 Edit my itinerary or set its visibility */
        patch: operations["ItinerariesController_update"];
        trace?: never;
    };
    "/api/itineraries/{id}/clone": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** ITN-21 Clone a public itinerary into a private copy */
        post: operations["ItinerariesController_clone"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/itineraries/{id}/flights": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** ITN-26 One-way or round-trip flights from an origin to the first day city */
        get: operations["ItinerariesController_getFlightsForItinerary"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/itineraries/{id}/hotels": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** ITN-25 Hotels available for a city group of my itinerary */
        get: operations["ItinerariesController_getHotelsForCityGroup"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/itineraries/{id}/pdf": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** ITN-28 Export or print my itinerary as PDF */
        get: operations["ItinerariesController_exportPdf"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/itineraries/{id}/days/{dayId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** ITN-07 Delete a day and cascade its activities, budgets and costs */
        delete: operations["ItinerariesController_deleteDay"];
        options?: never;
        head?: never;
        /** ITN-05 Edit a day's city and notes */
        patch: operations["ItinerariesController_updateDay"];
        trace?: never;
    };
    "/api/itineraries/{id}/transport-costs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** ITN-16 Add a transport cost to my itinerary */
        post: operations["ItinerariesController_addTransportCost"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/itineraries/{id}/days": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** ITN-05 Add a day to my itinerary */
        post: operations["ItinerariesController_addDay"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/itineraries/{id}/days/reorder": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** ITN-08 Move a day to a new position */
        patch: operations["ItinerariesController_reorderDays"];
        trace?: never;
    };
    "/api/itineraries/{id}/days/{dayId}/activities": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** ITN-10 Add an activity to my itinerary day */
        post: operations["ItinerariesController_addActivity"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/activities/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** ITN-10 Delete an activity from my itinerary */
        delete: operations["ActivitiesController_delete"];
        options?: never;
        head?: never;
        /** ITN-10 Edit an activity in my itinerary */
        patch: operations["ActivitiesController_update"];
        trace?: never;
    };
    "/api/activities/{id}/images": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** ITN-12 Attach an image to an activity (GEN-08) */
        post: operations["ActivitiesController_addImage"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/activities/{id}/images/{imageId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** ITN-12 Remove an image from an activity (GEN-08) */
        delete: operations["ActivitiesController_removeImage"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/transport-costs/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** ITN-16 Delete my transport cost */
        delete: operations["TransportCostsController_delete"];
        options?: never;
        head?: never;
        /** ITN-16 Edit my transport cost */
        patch: operations["TransportCostsController_update"];
        trace?: never;
    };
    "/api/budgets/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** ITN-14 Delete my budget entry */
        delete: operations["BudgetsController_delete"];
        options?: never;
        head?: never;
        /** ITN-14 Edit my budget entry */
        patch: operations["BudgetsController_update"];
        trace?: never;
    };
    "/api/exchange-rates/latest": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** ITN-18 Latest cached exchange rates (per 1 USD) and their date */
        get: operations["FxController_latest"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/posts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** BLG-02 / BLG-09 Browse or search paginated published posts */
        get: operations["BlogController_listPublished"];
        put?: never;
        /** BLG-01 / BLG-08 Create a post as draft or published */
        post: operations["BlogController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/posts/mine": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** BLG-03 List own posts including drafts */
        get: operations["BlogController_listMine"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/posts/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** BLG-02 / GEN-10 Read a published post page with author */
        get: operations["BlogController_getById"];
        put?: never;
        post?: never;
        /** BLG-04 Delete own post */
        delete: operations["BlogController_remove"];
        options?: never;
        head?: never;
        /** BLG-04 / BLG-08 Edit own post */
        patch: operations["BlogController_update"];
        trace?: never;
    };
    "/api/posts/{id}/comments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** BLG-05 / GEN-05 / GEN-10 List paginated comments on a published post in chronological order */
        get: operations["BlogController_listComments"];
        put?: never;
        /** BLG-05 Add a comment to a published post */
        post: operations["BlogController_createComment"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/comments/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** BLG-07 Delete own comment */
        delete: operations["BlogController_removeComment"];
        options?: never;
        head?: never;
        /** BLG-07 Edit own comment */
        patch: operations["BlogController_updateComment"];
        trace?: never;
    };
    "/api/posts/{id}/like": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** BLG-06 Like a published post (idempotent) */
        post: operations["BlogController_likePost"];
        /** BLG-06 Remove like from a published post (idempotent) */
        delete: operations["BlogController_unlikePost"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/posts/{id}/images": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** BLG-10 Attach an image to own post (GEN-08) */
        post: operations["BlogController_addImage"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/posts/{id}/images/{imageId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** BLG-10 Remove an image from own post (GEN-08) */
        delete: operations["BlogController_removeImage"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/tags/{tag}/posts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** BLG-08 List paginated published posts for a tag */
        get: operations["BlogController_listByTag"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/authors/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** BLG-12 Read a public author page with published posts and public itineraries */
        get: operations["BlogController_getAuthorPage"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/favourites": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** BON-02 List the current user's saved favourites */
        get: operations["FavouritesController_list"];
        put?: never;
        /** BON-02 Save a hotel or public itinerary to favourites */
        post: operations["FavouritesController_save"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/favourites/{targetType}/{targetId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** BON-02 Remove a hotel or itinerary from favourites */
        delete: operations["FavouritesController_remove"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/bookings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** ACC-17 List all flight and hotel bookings (read-only, filterable) */
        get: operations["AdminController_listBookings"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/audit-logs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** GEN-07 List admin actions (newest first, by action and date) */
        get: operations["AdminController_listAuditLogs"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/reports": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** GEN-10 List moderation reports filterable by status (defaults to open) */
        get: operations["AdminController_listReports"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/reports/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** GEN-10 Resolve an open report by dismissing, hiding, or deleting the content */
        patch: operations["AdminController_resolveReport"];
        trace?: never;
    };
    "/api/admin/content/{type}/{id}/hide": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** GEN-10 Directly hide a reportable content item by type and ID */
        patch: operations["AdminController_hideContent"];
        trace?: never;
    };
    "/api/admin/content/{type}/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** GEN-10 Directly delete a reportable content item by type and ID */
        delete: operations["AdminController_deleteContent"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/accounts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** ACC-14 List, search, and filter all user, moderator, and admin accounts */
        get: operations["AdminController_listAccounts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/providers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** BE-01 List airlines and hotels with status and moderator counts */
        get: operations["AdminController_listProviders"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/moderators": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** ACC-13 Create an airline or hotel moderator linked to an existing provider */
        post: operations["AdminController_createModerator"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/users/{id}/reset-password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** ACC-07a Reset a user or moderator password to a temporary password */
        post: operations["AdminController_resetUserPassword"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/accounts/{id}/suspend": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** ACC-15 / ACC-16 Suspend an active account and revoke its sessions */
        patch: operations["AdminController_suspendAccount"];
        trace?: never;
    };
    "/api/admin/accounts/{id}/reactivate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** ACC-15 / ACC-16 Reactivate a suspended account */
        patch: operations["AdminController_reactivateAccount"];
        trace?: never;
    };
    "/api/admin/providers/{type}/{id}/deactivate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** ACC-15 Deactivate an airline or hotel provider and notify its moderators */
        patch: operations["AdminController_deactivateProvider"];
        trace?: never;
    };
    "/api/admin/providers/{type}/{id}/reactivate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** ACC-15 Reactivate an airline or hotel provider and notify its moderators */
        patch: operations["AdminController_reactivateProvider"];
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        ResendVerificationDto: {
            /** @example traveler@example.test */
            email: string;
        };
        RegisterDto: {
            /** @example Aisha Al Rawahi */
            name: string;
            /** @example aisha@example.com */
            email: string;
            /**
             * @description 8 to 72 characters, including at least one letter and one digit.
             * @example travel2026
             */
            password: string;
            /**
             * @description The terms-and-privacy consent checkbox; must be true.
             * @enum {boolean}
             */
            acceptTerms: true;
        };
        ModeratorOfDto: {
            /** @enum {string} */
            providerType: "airline" | "hotel";
            /** @example 665f1c2e8b3a4d0012345678 */
            providerId: string;
        };
        MeDto: {
            /** @example 665f1c2e8b3a4d0012345678 */
            _id: string;
            /** @example Aisha Al Rawahi */
            name: string;
            /** @example aisha@example.com */
            email: string;
            /** @enum {string} */
            role: "user" | "admin" | "airline_moderator" | "hotel_moderator";
            /** @enum {string} */
            status: "active" | "suspended" | "deactivated";
            /** @example USD */
            preferredCurrency: string;
            moderatorOf?: components["schemas"]["ModeratorOfDto"];
            mustChangePassword: boolean;
        };
        AuthUserResponseDto: {
            user: components["schemas"]["MeDto"];
        };
        LoginDto: {
            /** @example aisha@example.com */
            email: string;
            /** @example travel2026 */
            password: string;
        };
        ChangePasswordDto: {
            /** @example travel2026 */
            currentPassword: string;
            /**
             * @description 8 to 72 characters, including at least one letter and one digit.
             * @example journey2027
             */
            newPassword: string;
        };
        ForgotPasswordDto: {
            /** @example aisha@example.com */
            email: string;
        };
        ResetPasswordDto: {
            /**
             * @description The token from the reset link
             * @example q3Jx0dB5yR8lW2nT6vZ1kM4pS7uC9eG0hI3jK5lN8oQ
             */
            token: string;
            /**
             * @description 8 to 72 characters, including at least one letter and one digit.
             * @example journey2027
             */
            newPassword: string;
        };
        ProfileDto: {
            /** @example 665f1c2e8b3a4d0012345678 */
            _id: string;
            /** @example Aisha Al Rawahi */
            name: string;
            /** @example aisha@example.com */
            email: string;
            /** @enum {string} */
            role: "user" | "admin" | "airline_moderator" | "hotel_moderator";
            /** @enum {string} */
            status: "active" | "suspended" | "deactivated";
            /** @example USD */
            preferredCurrency: string;
            moderatorOf?: components["schemas"]["ModeratorOfDto"];
            mustChangePassword: boolean;
            /** @example +968 9123 4567 */
            phone?: string;
        };
        UpdateProfileDto: {
            /**
             * @description Trimmed name, 1-100 UTF-16 code units. Non-BMP characters count as two, matching the user schema.
             * @example Aisha Al Rawahi
             */
            name?: string;
            /**
             * @description Optional '+', then 6-20 digits, spaces, brackets, dots or dashes. `null` removes the phone.
             * @example +968 9123 4567
             */
            phone?: string | null;
            /**
             * @description A supported currency code (GET /api/currencies).
             * @example EGP
             */
            preferredCurrency?: string;
        };
        DeactivateAccountDto: {
            /**
             * @description Must be true: the user confirmed they want to deactivate their account.
             * @enum {boolean}
             */
            confirm: true;
        };
        NotificationEntityDto: {
            /** @example flight_booking */
            type: string;
            /** @example 6736f0b2c5a1b2c3d4e5f602 */
            id: string;
        };
        NotificationResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f601 */
            _id: string;
            /**
             * @example booking_confirmed
             * @enum {string}
             */
            type: "booking_confirmed" | "booking_cancelled" | "refund_updated" | "flight_schedule_changed" | "flight_cancelled" | "account_suspended" | "account_reactivated" | "provider_deactivated" | "provider_reactivated";
            /** @example Flight booking confirmed */
            title: string;
            /** @example Your flight booking FB-1234 is confirmed. */
            message: string;
            entity?: components["schemas"]["NotificationEntityDto"];
            /**
             * Format: date-time
             * @description null while the notification is unread
             * @example null
             */
            readAt: string | null;
            /**
             * Format: date-time
             * @example 2026-11-15T12:00:00.000Z
             */
            createdAt: string;
        };
        PaginatedNotificationsResponseDto: {
            items: components["schemas"]["NotificationResponseDto"][];
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 12 */
            total: number;
            /** @example 2 */
            totalPages: number;
        };
        UnreadCountResponseDto: {
            /** @example 3 */
            count: number;
        };
        ReadAllResponseDto: {
            /**
             * @description How many notifications were marked as read
             * @example 3
             */
            updated: number;
        };
        CountryResponseDto: {
            /** @example EG */
            _id: string;
            /** @example Egypt */
            name: string;
            /** @example EGP */
            currency: string;
        };
        PaginatedCountriesResponseDto: {
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 8 */
            total: number;
            /** @example 1 */
            totalPages: number;
            items: components["schemas"]["CountryResponseDto"][];
        };
        CityResponseDto: {
            /** @example cairo */
            _id: string;
            /** @example Cairo */
            name: string;
            /** @example EG */
            countryCode: string;
        };
        PaginatedCitiesResponseDto: {
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 8 */
            total: number;
            /** @example 1 */
            totalPages: number;
            items: components["schemas"]["CityResponseDto"][];
        };
        AirportResponseDto: {
            /** @example CAI */
            _id: string;
            /** @example Cairo International Airport */
            name: string;
            /** @example cairo */
            cityId: string;
            /** @example EG */
            countryCode: string;
            /** @example Africa/Cairo */
            timeZone: string;
        };
        PaginatedAirportsResponseDto: {
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 8 */
            total: number;
            /** @example 1 */
            totalPages: number;
            items: components["schemas"]["AirportResponseDto"][];
        };
        CurrencyResponseDto: {
            /** @example EGP */
            _id: string;
            /** @example Egyptian Pound */
            name: string;
            /** @example 2 */
            minorUnits: number;
        };
        PaginatedCurrenciesResponseDto: {
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 8 */
            total: number;
            /** @example 1 */
            totalPages: number;
            items: components["schemas"]["CurrencyResponseDto"][];
        };
        AttractionResponseDto: {
            /** @example att-1 */
            _id: string;
            /** @example Giza Pyramids and Sphinx */
            name: string;
            /** @example cairo */
            cityId: string;
        };
        PaginatedAttractionsResponseDto: {
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 8 */
            total: number;
            /** @example 1 */
            totalPages: number;
            items: components["schemas"]["AttractionResponseDto"][];
        };
        CabinResponseDto: {
            _id: string;
            cabinClass: Record<string, never>;
            totalSeats: number;
            availableSeats: number;
            heldSeats: number;
            bookedSeats: number;
            priceMinor: number;
            freeBags: number;
            maxBagWeightKg: number;
        };
        FlightResponseDto: {
            _id: string;
            airlineId: string;
            /** @example MS 123 */
            flightNumber: string;
            departureAirportId: string;
            arrivalAirportId: string;
            /** Format: date-time */
            departureAt: string;
            /** Format: date-time */
            arrivalAt: string;
            /**
             * Format: date
             * @example 2027-03-14
             */
            departureLocalDate: string;
            durationMinutes: number;
            status: Record<string, never>;
            hasBookings: boolean;
            cabins: components["schemas"]["CabinResponseDto"][];
            /** @example America/New_York */
            departureTimeZone: string;
            /** @example Africa/Cairo */
            arrivalTimeZone: string;
        };
        AirlineLogoResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f601 */
            _id: string;
            /** @example /uploads/airline-logo.png */
            url: string;
        };
        AirlineBaggagePolicyResponseDto: {
            /** @example null */
            extraBagPriceMinor: number | null;
            /** @example 0 */
            maxExtraBagsPerPassenger: number;
        };
        CancellationTierResponseDto: {
            /** @example 7 */
            daysBefore: number;
            /** @example 80 */
            refundPercent: number;
        };
        AirlineResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f602 */
            _id: string;
            /** @example Cairo Air */
            name: string;
            /** @example CA */
            code: string;
            /** @example true */
            isActive: boolean;
            logo?: components["schemas"]["AirlineLogoResponseDto"];
            baggagePolicy: components["schemas"]["AirlineBaggagePolicyResponseDto"];
            cancellationTiers: components["schemas"]["CancellationTierResponseDto"][];
        };
        FlightSearchItemResponseDto: {
            flight: components["schemas"]["FlightResponseDto"];
            airline: components["schemas"]["AirlineResponseDto"];
            matchingCabins: components["schemas"]["CabinResponseDto"][];
        };
        PaginatedFlightSearchResponseDto: {
            items: components["schemas"]["FlightSearchItemResponseDto"][];
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 1 */
            total: number;
            /** @example 1 */
            totalPages: number;
        };
        RoundTripFlightSearchResponseDto: {
            outbound: components["schemas"]["PaginatedFlightSearchResponseDto"];
            inbound: components["schemas"]["PaginatedFlightSearchResponseDto"];
        };
        FlightDetailsResponseDto: {
            _id: string;
            airlineId: string;
            /** @example MS 123 */
            flightNumber: string;
            departureAirportId: string;
            arrivalAirportId: string;
            /** Format: date-time */
            departureAt: string;
            /** Format: date-time */
            arrivalAt: string;
            /**
             * Format: date
             * @example 2027-03-14
             */
            departureLocalDate: string;
            durationMinutes: number;
            status: Record<string, never>;
            hasBookings: boolean;
            cabins: components["schemas"]["CabinResponseDto"][];
            /** @example America/New_York */
            departureTimeZone: string;
            /** @example Africa/Cairo */
            arrivalTimeZone: string;
            airline: components["schemas"]["AirlineResponseDto"];
        };
        CreateFlightDto: {
            /** @example MS 123 */
            flightNumber: string;
            /** @example CAI */
            departureAirportId: string;
            /** @example DXB */
            arrivalAirportId: string;
            /**
             * @description Local departure time at the departure airport, without an offset
             * @example 2027-03-14T03:30
             */
            departureLocal: string;
            /**
             * @description Local arrival time at the arrival airport, without an offset
             * @example 2027-03-14T10:00
             */
            arrivalLocal: string;
        };
        AddFlightCabinDto: {
            /** @enum {string} */
            cabinClass: "economy" | "premium_economy" | "business" | "first";
            totalSeats: number;
            /** @description Price per seat in USD minor units (cents) */
            priceMinor: number;
            freeBags: number;
            /** @description Maximum weight in kilograms per bag */
            maxBagWeightKg: number;
        };
        UpdateFlightDto: {
            /** @example CAI */
            departureAirportId?: string;
            /** @example DXB */
            arrivalAirportId?: string;
            /** @example 2027-03-14T03:30 */
            departureLocal?: string;
            /** @example 2027-03-14T10:00 */
            arrivalLocal?: string;
        };
        UpdateFlightCabinDto: {
            priceMinor?: number;
            totalSeats?: number;
        };
        PaginatedFlightsResponseDto: {
            items: components["schemas"]["FlightResponseDto"][];
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 1 */
            total: number;
            /** @example 1 */
            totalPages: number;
        };
        CreateAirlineDto: {
            /** @example Cairo Air */
            name: string;
            /** @example CA */
            code: string;
        };
        UpdateAirlineDto: {
            /** @example Cairo Air */
            name?: string;
            /** @example CA */
            code?: string;
        };
        UpdateAirlineBaggagePolicyDto: {
            /**
             * @description Price per extra bag in USD minor units; null is allowed when maximum is zero
             * @example 2500
             */
            extraBagPriceMinor: number | null;
            /** @example 2 */
            maxExtraBagsPerPassenger: number;
        };
        AirlineCancellationTierDto: {
            /** @example 7 */
            daysBefore: number;
            /** @example 80 */
            refundPercent: number;
        };
        UpdateAirlineCancellationPolicyDto: {
            /** @description Unique non-negative daysBefore thresholds and integer refund percentages from 0 to 100. An empty array is allowed. */
            tiers: components["schemas"]["AirlineCancellationTierDto"][];
        };
        SeatResponseDto: {
            /** @example 12C */
            seatNumber: string;
            available: boolean;
        };
        CabinSeatMapResponseDto: {
            /** @description `_id` of the cabin inside the flight */
            cabinId: string;
            /** @enum {string} */
            cabinClass: "economy" | "premium_economy" | "business" | "first";
            seatsPerRow: number;
            /** @description false for a cabin too large for a seat map; `seats` is then empty */
            seatSelection: boolean;
            seats: components["schemas"]["SeatResponseDto"][];
        };
        FlightSeatMapResponseDto: {
            _id: string;
            cabins: components["schemas"]["CabinSeatMapResponseDto"][];
        };
        FlightSegmentRequestDto: {
            /** @example 6553a1f0c2b4e8a9d0f1a234 */
            flightId: string;
            /** @example 6553a1f0c2b4e8a9d0f1a235 */
            cabinId: string;
        };
        PassengerRequestDto: {
            /**
             * @example adult
             * @enum {string}
             */
            type: "adult" | "child" | "infant";
            /** @example Aya Amr */
            fullName: string;
            /**
             * @description YYYY-MM-DD
             * @example 1990-01-01
             */
            dateOfBirth: string;
            /**
             * @description Passport or ID number
             * @example A12345678
             */
            documentNumber: string;
            /** @example 1 */
            extraBagCount: number;
            /**
             * @description Weight per extra bag in kg; required (> 0) when extraBagCount > 0. 0 is allowed with no extra bags.
             * @example 20
             */
            extraBagWeightKg?: number;
        };
        FlightQuoteRequestDto: {
            /**
             * @example one_way
             * @enum {string}
             */
            tripType: "one_way" | "round_trip";
            segments: components["schemas"]["FlightSegmentRequestDto"][];
            passengers: components["schemas"]["PassengerRequestDto"][];
        };
        QuotedSegmentPolicyResponseDto: {
            cancellationTiers: components["schemas"]["CancellationTierResponseDto"][];
            /** @example 1 */
            freeBags: number;
            /** @example 23 */
            maxBagWeightKg: number;
            /**
             * @description 0 when no extra bags are sold
             * @example 3000
             */
            extraBagPriceMinor: number;
            /** @example 2 */
            maxExtraBagsPerPassenger: number;
        };
        QuotedSegmentResponseDto: {
            /** @enum {string} */
            direction: "outbound" | "return";
            flightId: string;
            cabinId: string;
            /** @enum {string} */
            cabinClass: "economy" | "premium_economy" | "business" | "first";
            airlineId: string;
            /** @example Nile Air */
            airlineName: string;
            /** @example MS123 */
            flightNumber: string;
            /** @example CAI */
            departureAirportId: string;
            /** @example DXB */
            arrivalAirportId: string;
            /**
             * Format: date-time
             * @description UTC instant
             */
            departureAt: string;
            /**
             * Format: date-time
             * @description UTC instant
             */
            arrivalAt: string;
            /**
             * @description Fare per seat, minor units
             * @example 20000
             */
            fareMinor: number;
            policy: components["schemas"]["QuotedSegmentPolicyResponseDto"];
        };
        QuotedPassengerResponseDto: {
            /** @enum {string} */
            type: "adult" | "child" | "infant";
            /** @example Aya Amr */
            fullName: string;
            /** @example 1990-01-01 */
            dateOfBirth: string;
            /** @example A12345678 */
            documentNumber: string;
            /** @example 1 */
            extraBagCount: number;
            /** @example 20 */
            extraBagWeightKg?: number;
        };
        QuotePricingResponseDto: {
            /** @example 22000 */
            fareTotalMinor: number;
            /** @example 3000 */
            baggageTotalMinor: number;
            /** @example 25000 */
            totalMinor: number;
            /** @example USD */
            currency: string;
        };
        FlightQuoteResponseDto: {
            /** @enum {string} */
            tripType: "one_way" | "round_trip";
            /**
             * @description Adults + children
             * @example 1
             */
            seatCount: number;
            segments: components["schemas"]["QuotedSegmentResponseDto"][];
            passengers: components["schemas"]["QuotedPassengerResponseDto"][];
            pricing: components["schemas"]["QuotePricingResponseDto"];
        };
        FlightHoldResponseDto: {
            /** @enum {string} */
            tripType: "one_way" | "round_trip";
            /**
             * @description Adults + children
             * @example 1
             */
            seatCount: number;
            segments: components["schemas"]["QuotedSegmentResponseDto"][];
            passengers: components["schemas"]["QuotedPassengerResponseDto"][];
            pricing: components["schemas"]["QuotePricingResponseDto"];
            /** @example 6553a1f0c2b4e8a9d0f1a2b3 */
            bookingId: string;
            /**
             * @example pending_payment
             * @enum {string}
             */
            status: "pending_payment";
            /**
             * Format: date-time
             * @description UTC instant; the hold ends 10 minutes after it was created
             */
            holdExpiresAt: string;
        };
        MyFlightBookingSegmentSummaryResponseDto: {
            /** @enum {string} */
            direction: "outbound" | "return";
            /** @example MS100 */
            flightNumber: string;
            /** @example CAI */
            departureAirportId: string;
            /** @example DXB */
            arrivalAirportId: string;
            /**
             * Format: date-time
             * @description UTC instant
             */
            departureAt: string;
            /**
             * Format: date-time
             * @description UTC instant
             */
            arrivalAt: string;
            /** @enum {string} */
            cabinClass: "economy" | "premium_economy" | "business" | "first";
        };
        MyFlightBookingPassengerSummaryResponseDto: {
            /** @enum {string} */
            type: "adult" | "child" | "infant";
            /** @example Aya Amr */
            fullName: string;
        };
        MyFlightBookingPricingSummaryResponseDto: {
            /** @example 25000 */
            totalMinor: number;
            /** @example USD */
            currency: string;
        };
        MyFlightBookingSummaryResponseDto: {
            /** @example 6553a1f0c2b4e8a9d0f1a2b3 */
            _id: string;
            /**
             * @description Set only once the booking is confirmed
             * @example FBABC123
             */
            reference?: string;
            /** @enum {string} */
            status: "pending_payment" | "confirmed" | "completed" | "expired" | "cancelled";
            /** @enum {string} */
            tripType: "one_way" | "round_trip";
            /**
             * Format: date-time
             * @description Outbound departure, UTC
             */
            firstDepartureAt: string;
            /**
             * Format: date-time
             * @description When the unpaid hold ends, UTC (BE-02); only meaningful while pending_payment
             */
            holdExpiresAt: string;
            segments: components["schemas"]["MyFlightBookingSegmentSummaryResponseDto"][];
            passengers: components["schemas"]["MyFlightBookingPassengerSummaryResponseDto"][];
            /**
             * @description Adults + children
             * @example 1
             */
            seatCount: number;
            pricing: components["schemas"]["MyFlightBookingPricingSummaryResponseDto"];
        };
        PaginatedMyFlightBookingsResponseDto: {
            items: components["schemas"]["MyFlightBookingSummaryResponseDto"][];
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 1 */
            total: number;
            /** @example 1 */
            totalPages: number;
        };
        MyFlightBookingSegmentResponseDto: {
            /** @enum {string} */
            direction: "outbound" | "return";
            /** @example MS100 */
            flightNumber: string;
            /** @example CAI */
            departureAirportId: string;
            /** @example DXB */
            arrivalAirportId: string;
            /**
             * Format: date-time
             * @description UTC instant
             */
            departureAt: string;
            /**
             * Format: date-time
             * @description UTC instant
             */
            arrivalAt: string;
            /** @enum {string} */
            cabinClass: "economy" | "premium_economy" | "business" | "first";
            /** @example 6553a1f0c2b4e8a9d0f1e202 */
            flightId: string;
            /** @example 6553a1f0c2b4e8a9d0f1e201 */
            airlineId: string;
            /**
             * @description Fare per seat at hold time, minor units
             * @example 20000
             */
            fareMinor: number;
            policy: components["schemas"]["QuotedSegmentPolicyResponseDto"];
        };
        CancellationResponseDto: {
            /** Format: date-time */
            cancelledAt: string;
            /** @enum {string} */
            cancelledBy: "user" | "provider";
            /** @example 50 */
            refundPercent: number;
            /** @example 12500 */
            refundAmountMinor: number;
        };
        FlightRefundResponseDto: {
            refundId: string;
            /** @enum {string} */
            bookingType: "flight";
            bookingId: string;
            /** @example 20000 */
            amountMinor: number;
            /** @example USD */
            currency: string;
            /** @enum {string} */
            reason: "user_cancellation" | "provider_cancellation" | "late_payment" | "booking_change";
            /** @enum {string} */
            status: "pending" | "refunded" | "failed";
        };
        MyFlightBookingResponseDto: {
            /** @example 6553a1f0c2b4e8a9d0f1a2b3 */
            _id: string;
            /**
             * @description Set only once the booking is confirmed
             * @example FBABC123
             */
            reference?: string;
            /** @enum {string} */
            status: "pending_payment" | "confirmed" | "completed" | "expired" | "cancelled";
            /** @enum {string} */
            tripType: "one_way" | "round_trip";
            segments: components["schemas"]["MyFlightBookingSegmentResponseDto"][];
            passengers: components["schemas"]["QuotedPassengerResponseDto"][];
            /**
             * @description Adults + children
             * @example 1
             */
            seatCount: number;
            pricing: components["schemas"]["QuotePricingResponseDto"];
            /** Format: date-time */
            holdExpiresAt: string;
            /** Format: date-time */
            confirmedAt?: string;
            /** Format: date-time */
            expiredAt?: string;
            /** Format: date-time */
            completedAt?: string;
            cancellation?: components["schemas"]["CancellationResponseDto"];
            /** @description PAY-03 refund and its status (pending, refunded, failed); null when no refund was issued */
            refund: components["schemas"]["FlightRefundResponseDto"] | null;
            /** @description FLT-27 change refund with its independent status; null when none was issued */
            changeRefund: components["schemas"]["FlightRefundResponseDto"] | null;
            /** Format: date-time */
            createdAt: string;
        };
        FlightRefundPreviewResponseDto: {
            /** @example 50 */
            percent: number;
            /**
             * @description Minor units, on the booking total
             * @example 20000
             */
            amountMinor: number;
            /** @example USD */
            currency: string;
        };
        FlightChangePreviewResponseDto: {
            /** @enum {string} */
            direction: "outbound" | "return";
            segment: components["schemas"]["QuotedSegmentResponseDto"];
            /** @description The booking’s pricing once the change is applied */
            pricing: components["schemas"]["QuotePricingResponseDto"];
            /**
             * @description New total − paid total, minor units: > 0 to pay, < 0 refunded in full, 0 nothing moves
             * @example 10000
             */
            differenceMinor: number;
        };
        FlightChangeRequestDto: {
            /**
             * @description The segment to replace
             * @enum {string}
             */
            direction: "outbound" | "return";
            /**
             * @description The new flight, same route; the same cabin class is used
             * @example 6553a1f0c2b4e8a9d0f1b004
             */
            flightId: string;
            /**
             * @description Accepts the new flight’s policies (shown by the preview)
             * @example true
             * @enum {boolean}
             */
            acceptPolicies: true;
        };
        ChangedFlightBookingResponseDto: {
            /** @enum {string} */
            direction: "outbound" | "return";
            segment: components["schemas"]["QuotedSegmentResponseDto"];
            /** @description The booking’s pricing once the change is applied */
            pricing: components["schemas"]["QuotePricingResponseDto"];
            /**
             * @description New total − paid total, minor units: > 0 to pay, < 0 refunded in full, 0 nothing moves
             * @example 10000
             */
            differenceMinor: number;
            /** @example 6553a1f0c2b4e8a9d0f1a2b3 */
            bookingId: string;
            /** @example FBABC123 */
            reference: string;
            /** @enum {string} */
            status: "confirmed";
            /** @description True when applied now (same or lower fare); false when it waits for payment */
            applied: boolean;
            /**
             * Format: date-time
             * @description When the held seats are released if unpaid; null when applied
             */
            holdExpiresAt: string | null;
            /** @description The change’s id in the booking’s history */
            changeId: string;
            /** @description The lower fare refunded in full; null when the fare is the same */
            refund: components["schemas"]["FlightRefundResponseDto"] | null;
        };
        CancelFlightBookingDto: Record<string, never>;
        FlightCancellationResponseDto: {
            /** Format: date-time */
            cancelledAt: string;
            /** @enum {string} */
            cancelledBy: "user";
            /** @example 50 */
            refundPercent: number;
            /** @example 20000 */
            refundAmountMinor: number;
        };
        CancelledFlightBookingResponseDto: {
            /** @example 6553a1f0c2b4e8a9d0f1a2b3 */
            _id: string;
            /** @example FBABC123 */
            reference: string;
            /** @enum {string} */
            status: "cancelled";
            cancellation: components["schemas"]["FlightCancellationResponseDto"];
            /** @description Null when no refund is due (0%) */
            refund: components["schemas"]["FlightRefundResponseDto"] | null;
            /** @description Additional paid-change cancellation refund and its independent status; null when none is due */
            changeRefund: components["schemas"]["FlightRefundResponseDto"] | null;
        };
        FlightModeratorBookingResponseDto: {
            /** @example FBABC123 */
            reference: string;
            /**
             * @example [
             *       "Aya Amr",
             *       "Jana Test"
             *     ]
             */
            passengerNames: string[];
            /** @enum {string} */
            cabinClass: "economy" | "premium_economy" | "business" | "first";
            /**
             * @description Number of adult and child seats in the booking
             * @example 2
             */
            seatCount: number;
            /** @enum {string} */
            status: "confirmed" | "cancelled";
        };
        FlightCabinAvailabilityResponseDto: {
            /** @enum {string} */
            cabinClass: "economy" | "premium_economy" | "business" | "first";
            /**
             * @description Seats currently available
             * @example 48
             */
            availableSeats: number;
        };
        FlightModeratorBookingsPageResponseDto: {
            items: components["schemas"]["FlightModeratorBookingResponseDto"][];
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 1 */
            total: number;
            /** @example 1 */
            totalPages: number;
            seatsRemainingPerCabin: components["schemas"]["FlightCabinAvailabilityResponseDto"][];
        };
        BookingSeatResponseDto: {
            flightId: string;
            cabinId: string;
            passengerId: string;
            /** @example 12C */
            seatNumber: string;
        };
        SelectSeatDto: {
            /** @description A flight of this booking (`segments[].flightId`) */
            flightId: string;
            /** @description A passenger of this booking (`passengers[]._id`) */
            passengerId: string;
            /**
             * @description Row and letter from the seat map (GET /api/flights/:id/seats); `null` releases the passenger’s seat
             * @example 12C
             */
            seatNumber: string | null;
        };
        CreatePaymentDto: {
            /**
             * @example flight
             * @enum {string}
             */
            bookingType: "flight" | "hotel";
            /** @example 6553a1f0c2b4e8a9d0f1a2b3 */
            bookingId: string;
            /**
             * @description FLT-27: pay the flight change waiting for payment (the changeId from PATCH change-flight) instead of the booking
             * @example 6553a1f0c2b4e8a9d0f1a2b9
             */
            changeId?: string;
        };
        PaymentSessionResponseDto: {
            /** @example 6553a1f0c2b4e8a9d0f1a2b4 */
            paymentId: string;
            /**
             * @description The PaymentIntent client secret: the only Stripe value the browser sees
             * @example pi_3Abc_secret_xyz
             */
            clientSecret: string;
            /**
             * @description Minor units
             * @example 25000
             */
            amountMinor: number;
            /** @example USD */
            currency: string;
            /**
             * Format: date-time
             * @description UTC instant; pay before it
             */
            holdExpiresAt: string;
        };
        WebhookAckResponseDto: {
            /** @example true */
            received: boolean;
        };
        PaymentResponseDto: {
            /** @example 6553a1f0c2b4e8a9d0f1a2b4 */
            _id: string;
            /** @enum {string} */
            bookingType: "flight" | "hotel";
            /** @example 6553a1f0c2b4e8a9d0f1a2b3 */
            bookingId: string;
            /**
             * @description Minor units
             * @example 25000
             */
            amountMinor: number;
            /** @example USD */
            currency: string;
            /** @enum {string} */
            status: "pending" | "failed" | "succeeded" | "canceled";
            /** Format: date-time */
            createdAt: string;
        };
        PolicyTierResponseDto: {
            /** @example 7 */
            daysBefore: number;
            /** @example 100 */
            refundPercent: number;
        };
        FlightSegmentPoliciesResponseDto: {
            /**
             * @example outbound
             * @enum {string}
             */
            direction: "outbound" | "return";
            /** @example MS777 */
            flightNumber: string;
            cancellationTiers: components["schemas"]["PolicyTierResponseDto"][];
            /** @example 1 */
            freeBags: number;
            /** @example 23 */
            maxBagWeightKg: number;
            /**
             * @description Minor units
             * @example 5000
             */
            extraBagPriceMinor: number;
            /** @example 2 */
            maxExtraBagsPerPassenger: number;
        };
        FlightPoliciesResponseDto: {
            /**
             * @example flight
             * @enum {string}
             */
            bookingType: "flight";
            /** @example 6553a1f0c2b4e8a9d0f1a2b3 */
            bookingId: string;
            segments: components["schemas"]["FlightSegmentPoliciesResponseDto"][];
            accepted: boolean;
            /** Format: date-time */
            acceptedAt: string | null;
        };
        HotelPoliciesResponseDto: {
            /**
             * @example hotel
             * @enum {string}
             */
            bookingType: "hotel";
            /** @example 6553a1f0c2b4e8a9d0f1a2b3 */
            bookingId: string;
            cancellationTiers: components["schemas"]["PolicyTierResponseDto"][];
            /** @example 14:00 */
            checkInTime: string;
            /** @example 11:00 */
            checkOutTime: string;
            accepted: boolean;
            /** Format: date-time */
            acceptedAt: string | null;
        };
        AcceptPoliciesDto: {
            /**
             * @example true
             * @enum {boolean}
             */
            accepted: true;
        };
        PolicyAcceptanceResponseDto: {
            /** @enum {string} */
            bookingType: "flight" | "hotel";
            /** @example 6553a1f0c2b4e8a9d0f1a2b3 */
            bookingId: string;
            /**
             * @example true
             * @enum {boolean}
             */
            accepted: true;
            /**
             * Format: date-time
             * @description UTC instant, set by the server
             */
            acceptedAt: string;
        };
        RefundResponseDto: {
            /** @example 6553a1f0c2b4e8a9d0f1a2b5 */
            refundId: string;
            /** @enum {string} */
            bookingType: "flight" | "hotel";
            /** @example 6553a1f0c2b4e8a9d0f1a2b3 */
            bookingId: string;
            /**
             * @description Minor units
             * @example 10000
             */
            amountMinor: number;
            /** @example USD */
            currency: string;
            /** @enum {string} */
            reason: "user_cancellation" | "provider_cancellation" | "late_payment" | "booking_change";
            /** @enum {string} */
            status: "pending" | "refunded" | "failed";
        };
        HotelPhotoResponseDto: {
            _id: string;
            key: string;
            /** @example /uploads/hotel.jpg */
            url: string;
        };
        HotelCancellationTierResponseDto: {
            daysBefore: number;
            refundPercent: number;
        };
        HotelCancellationPolicyResponseDto: {
            tiers: components["schemas"]["HotelCancellationTierResponseDto"][];
        };
        HotelRatingSummaryResponseDto: {
            average: number | null;
            count: number;
        };
        HotelSearchResponseDto: {
            _id: string;
            name: string;
            address: string;
            /** @example cairo */
            cityId: string;
            /**
             * @description Derived from the selected city
             * @example EG
             */
            countryCode: string;
            description?: string;
            photos: components["schemas"]["HotelPhotoResponseDto"][];
            starRating?: number;
            amenities: string[];
            /** @example 14:00 */
            checkInTime: string;
            /** @example 12:00 */
            checkOutTime: string;
            cancellationPolicy: components["schemas"]["HotelCancellationPolicyResponseDto"];
            isActive: boolean;
            ratingSummary: components["schemas"]["HotelRatingSummaryResponseDto"];
            /** @description Cheapest room that can join a selection of the requested number of rooms covering all guests; per night in USD cents, not the combined rooms or total stay price */
            pricePerNightMinor: number;
        };
        PaginatedHotelSearchResponseDto: {
            items: components["schemas"]["HotelSearchResponseDto"][];
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 1 */
            total: number;
            /** @example 1 */
            totalPages: number;
        };
        AvailableRoomResponseDto: {
            _id: string;
            hotelId: string;
            /** @description New room names are trimmed and lowercase; legacy names retain their stored capitalization */
            name: string;
            type: string;
            beds: number;
            maxOccupancy: number;
            /** @description Current nightly price in USD cents; existing reservations keep their price snapshot */
            pricePerNightMinor: number;
            /** @description Nightly price times the number of nights, in USD cents. Viewing a room does not hold it or lock its price. */
            totalMinor: number;
        };
        PaginatedAvailableRoomsResponseDto: {
            items: components["schemas"]["AvailableRoomResponseDto"][];
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 1 */
            total: number;
            /** @example 1 */
            totalPages: number;
        };
        HotelProfileResponseDto: {
            _id: string;
            name: string;
            address: string;
            /** @example cairo */
            cityId: string;
            /**
             * @description Derived from the selected city
             * @example EG
             */
            countryCode: string;
            description?: string;
            photos: components["schemas"]["HotelPhotoResponseDto"][];
            starRating?: number;
            amenities: string[];
            /** @example 14:00 */
            checkInTime: string;
            /** @example 12:00 */
            checkOutTime: string;
            cancellationPolicy: components["schemas"]["HotelCancellationPolicyResponseDto"];
            isActive: boolean;
            ratingSummary: components["schemas"]["HotelRatingSummaryResponseDto"];
        };
        PatchRoomDto: {
            beds?: number;
            maxOccupancy?: number;
            /**
             * @description Price per night in USD minor units (cents)
             * @example 10000
             */
            pricePerNightMinor?: number;
            /**
             * @description HTL-06: send only `isActive: false` to deactivate the room; it cannot be combined with other fields
             * @enum {boolean}
             */
            isActive?: false;
        };
        RoomAvailabilityResponseDto: {
            /**
             * Format: date
             * @example 2026-12-01
             */
            fromDate: string;
            /**
             * Format: date
             * @example 2026-12-31
             */
            toDate: string;
        };
        RoomResponseDto: {
            _id: string;
            hotelId: string;
            /** @description New room names are trimmed and lowercase; legacy names retain their stored capitalization */
            name: string;
            type: string;
            beds: number;
            maxOccupancy: number;
            /** @description Current nightly price in USD cents; existing reservations keep their price snapshot */
            pricePerNightMinor: number;
            isActive: boolean;
            /** @description Inclusive bookable nights, sorted, without overlaps and with adjacent ranges merged */
            availability: components["schemas"]["RoomAvailabilityResponseDto"][];
            hasEverBeenReserved: boolean;
        };
        RoomAvailabilityDto: {
            /**
             * Format: date
             * @description First bookable night, inclusive (YYYY-MM-DD)
             * @example 2026-12-01
             */
            fromDate: string;
            /**
             * Format: date
             * @description Last bookable night, inclusive; not a checkout date. Ranges entirely in the past are allowed, but booking check-in dates cannot be in the past.
             * @example 2026-12-05
             */
            toDate: string;
        };
        RoomBlockResponseDto: {
            /** @description ID of the created or removed block */
            blockId: string;
        };
        RoomAvailabilityOperationDto: {
            /** @enum {string} */
            op: "SET_RANGES" | "BLOCK" | "UNBLOCK";
            /** @description SET_RANGES only. Replaces all bookable ranges. Overlaps are rejected, adjacent ranges are merged. An empty list clears availability only when no reservation nights from today onward would be excluded. */
            ranges?: components["schemas"]["RoomAvailabilityDto"][];
            /**
             * Format: date
             * @description BLOCK only; first blocked night, inclusive
             * @example 2026-12-10
             */
            fromDate?: string;
            /**
             * Format: date
             * @description BLOCK only; last blocked night, inclusive. Maximum 365 nights including both endpoints.
             * @example 2026-12-12
             */
            toDate?: string;
            /** @description UNBLOCK only; removes the entire named block */
            blockId?: string;
        };
        CreateRoomDto: {
            /** @description Stored trimmed and lowercase; unique within the hotel ignoring case */
            name: string;
            /** @example Deluxe King */
            type: string;
            beds: number;
            maxOccupancy: number;
            /**
             * @description Price per night in USD minor units (cents)
             * @example 10000
             */
            pricePerNightMinor: number;
        };
        PaginatedRoomsResponseDto: {
            items: components["schemas"]["RoomResponseDto"][];
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 1 */
            total: number;
            /** @example 1 */
            totalPages: number;
        };
        HotelCancellationTierDto: {
            /** @example 7 */
            daysBefore: number;
            /** @example 100 */
            refundPercent: number;
        };
        HotelCancellationPolicyDto: {
            /** @description Unique daysBefore thresholds. Refunds use the highest threshold not exceeding days remaining before check-in; no matching tier means 0%. An empty array is allowed. */
            tiers: components["schemas"]["HotelCancellationTierDto"][];
        };
        UpdateHotelPoliciesDto: {
            /** @example 14:00 */
            checkInTime: string;
            /** @example 12:00 */
            checkOutTime: string;
            cancellationPolicy: components["schemas"]["HotelCancellationPolicyDto"];
        };
        CreateHotelDto: {
            name: string;
            address: string;
            /** @description Exact city ID from the reference dataset */
            cityId: string;
            description?: string;
            starRating?: number;
            /** @description Unique amenities, each 1-50 characters */
            amenities?: string[];
        };
        UpdateHotelDto: {
            name?: string;
            address?: string;
            /** @description Exact city ID from the reference dataset */
            cityId?: string;
            description?: string;
            starRating?: number;
            /** @description Unique amenities, each 1-50 characters */
            amenities?: string[];
        };
        RoomRequestDto: {
            /** @example 6553a1f0c2b4e8a9d0f1a301 */
            roomId: string;
            /**
             * @description A room may have only children, if another room has an adult (HTL-16)
             * @example 2
             */
            adults: number;
            /**
             * @description Age of each child, 0-17; empty when there are none
             * @example [
             *       7
             *     ]
             */
            childAges: number[];
        };
        HotelHoldRequestDto: {
            /** @example 6553a1f0c2b4e8a9d0f1a300 */
            hotelId: string;
            /**
             * @description YYYY-MM-DD
             * @example 2026-12-10
             */
            checkInDate: string;
            /**
             * @description YYYY-MM-DD; not charged (nights run up to the day before)
             * @example 2026-12-13
             */
            checkOutDate: string;
            rooms: components["schemas"]["RoomRequestDto"][];
        };
        HeldRoomResponseDto: {
            /** @example 6553a1f0c2b4e8a9d0f1a301 */
            roomId: string;
            /** @example 101 */
            roomName: string;
            /** @example Double */
            roomType: string;
            /**
             * @description Minor units, at hold time
             * @example 10000
             */
            pricePerNightMinor: number;
            /** @example 2 */
            adults: number;
            /**
             * @example [
             *       7
             *     ]
             */
            childAges: number[];
            /**
             * @description nights × pricePerNightMinor
             * @example 30000
             */
            subtotalMinor: number;
        };
        HotelPolicyResponseDto: {
            cancellationTiers: components["schemas"]["CancellationTierResponseDto"][];
            /** @example 14:00 */
            checkInTime: string;
            /** @example 12:00 */
            checkOutTime: string;
        };
        HotelHoldResponseDto: {
            /** @example 6553a1f0c2b4e8a9d0f1a2b3 */
            reservationId: string;
            /**
             * @example pending_payment
             * @enum {string}
             */
            status: "pending_payment";
            /** @example 6553a1f0c2b4e8a9d0f1a300 */
            hotelId: string;
            /** @example Nile View */
            hotelName: string;
            /**
             * @description YYYY-MM-DD
             * @example 2026-12-10
             */
            checkInDate: string;
            /**
             * @description YYYY-MM-DD
             * @example 2026-12-13
             */
            checkOutDate: string;
            /** @example 3 */
            nights: number;
            rooms: components["schemas"]["HeldRoomResponseDto"][];
            /**
             * @description Minor units
             * @example 30000
             */
            totalMinor: number;
            /** @example USD */
            currency: string;
            policy: components["schemas"]["HotelPolicyResponseDto"];
            /**
             * Format: date-time
             * @description UTC instant; the hold ends 10 minutes after it was created
             */
            holdExpiresAt: string;
        };
        HotelReservationRoomResponseDto: {
            /** @example 6553a1f0c2b4e8a9d0f1a301 */
            roomId: string;
            /** @example 101 */
            roomName: string;
            /** @example Double */
            roomType: string;
            /**
             * @description Minor units, at hold time
             * @example 10000
             */
            pricePerNightMinor: number;
            /** @example 2 */
            adults: number;
            /**
             * @example [
             *       7
             *     ]
             */
            childAges: number[];
            /**
             * @description nights × pricePerNightMinor
             * @example 30000
             */
            subtotalMinor: number;
        };
        HotelReservationSummaryResponseDto: {
            /** @example 6553a1f0c2b4e8a9d0f1a2b3 */
            _id: string;
            /**
             * @description Set only once confirmed (HTL-17)
             * @example HRAB12CD
             */
            reference?: string;
            /**
             * @example confirmed
             * @enum {string}
             */
            status: "pending_payment" | "confirmed" | "completed" | "expired" | "cancelled";
            /** @example 6553a1f0c2b4e8a9d0f1a300 */
            hotelId: string;
            /** @example Nile View */
            hotelName: string;
            /**
             * @description YYYY-MM-DD
             * @example 2026-12-10
             */
            checkInDate: string;
            /**
             * @description YYYY-MM-DD
             * @example 2026-12-13
             */
            checkOutDate: string;
            /** @example 3 */
            nights: number;
            rooms: components["schemas"]["HotelReservationRoomResponseDto"][];
            /**
             * @description Minor units
             * @example 30000
             */
            totalMinor: number;
            /** @example USD */
            currency: string;
            /**
             * Format: date-time
             * @description When the unpaid hold ends, UTC (BE-02); only meaningful while pending_payment
             * @example 2026-11-20T10:10:00.000Z
             */
            holdExpiresAt: string;
        };
        PaginatedHotelReservationsResponseDto: {
            items: components["schemas"]["HotelReservationSummaryResponseDto"][];
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 1 */
            total: number;
            /** @example 1 */
            totalPages: number;
        };
        HotelReservationCancellationTierResponseDto: {
            /** @example 3 */
            daysBefore: number;
            /** @example 50 */
            refundPercent: number;
        };
        HotelReservationPolicyResponseDto: {
            cancellationTiers: components["schemas"]["HotelReservationCancellationTierResponseDto"][];
            /** @example 14:00 */
            checkInTime: string;
            /** @example 12:00 */
            checkOutTime: string;
        };
        HotelReservationCancellationResponseDto: {
            /**
             * Format: date-time
             * @example 2026-12-01T10:00:00.000Z
             */
            cancelledAt: string;
            /**
             * @example user
             * @enum {string}
             */
            cancelledBy: "user" | "provider";
            /** @example 50 */
            refundPercent: number;
            /**
             * @description Minor units
             * @example 15000
             */
            refundAmountMinor: number;
        };
        HotelRefundResponseDto: {
            refundId: string;
            /** @enum {string} */
            bookingType: "hotel";
            bookingId: string;
            /** @example 5000 */
            amountMinor: number;
            /** @example USD */
            currency: string;
            /** @enum {string} */
            reason: "user_cancellation" | "provider_cancellation" | "late_payment";
            /** @enum {string} */
            status: "pending" | "refunded" | "failed";
        };
        HotelReservationDetailResponseDto: {
            /** @example 6553a1f0c2b4e8a9d0f1a2b3 */
            _id: string;
            /**
             * @description Set only once confirmed (HTL-17)
             * @example HRAB12CD
             */
            reference?: string;
            /**
             * @example confirmed
             * @enum {string}
             */
            status: "pending_payment" | "confirmed" | "completed" | "expired" | "cancelled";
            /** @example 6553a1f0c2b4e8a9d0f1a300 */
            hotelId: string;
            /** @example Nile View */
            hotelName: string;
            /**
             * @description YYYY-MM-DD
             * @example 2026-12-10
             */
            checkInDate: string;
            /**
             * @description YYYY-MM-DD
             * @example 2026-12-13
             */
            checkOutDate: string;
            /** @example 3 */
            nights: number;
            rooms: components["schemas"]["HotelReservationRoomResponseDto"][];
            /**
             * @description Minor units
             * @example 30000
             */
            totalMinor: number;
            /** @example USD */
            currency: string;
            /**
             * Format: date-time
             * @description When the unpaid hold ends, UTC (BE-02); only meaningful while pending_payment
             * @example 2026-11-20T10:10:00.000Z
             */
            holdExpiresAt: string;
            policy: components["schemas"]["HotelReservationPolicyResponseDto"];
            /**
             * Format: date-time
             * @example 2026-11-20T10:03:00.000Z
             */
            confirmedAt?: string;
            /**
             * Format: date-time
             * @example 2026-11-20T10:10:00.000Z
             */
            expiredAt?: string;
            /**
             * Format: date-time
             * @example 2026-12-14T00:00:00.000Z
             */
            completedAt?: string;
            cancellation?: components["schemas"]["HotelReservationCancellationResponseDto"];
            /** @description PAY-03 refund and its status (pending, refunded, failed); null when no refund was issued */
            refund: components["schemas"]["HotelRefundResponseDto"] | null;
            /**
             * Format: date-time
             * @example 2026-11-20T10:00:00.000Z
             */
            createdAt: string;
            /**
             * Format: date-time
             * @example 2026-11-20T10:03:00.000Z
             */
            updatedAt: string;
        };
        HotelRefundPreviewResponseDto: {
            /** @example 50 */
            percent: number;
            /**
             * @description Minor units, on the full total
             * @example 5000
             */
            amountMinor: number;
            /** @example USD */
            currency: string;
        };
        CancelHotelReservationDto: Record<string, never>;
        HotelCancellationResponseDto: {
            /** Format: date-time */
            cancelledAt: string;
            /** @enum {string} */
            cancelledBy: "user";
            /** @example 50 */
            refundPercent: number;
            /** @example 5000 */
            refundAmountMinor: number;
        };
        CancelledHotelReservationResponseDto: {
            /** @example 6553a1f0c2b4e8a9d0f1a2b3 */
            _id: string;
            /** @example HRABCDEF */
            reference: string;
            /** @enum {string} */
            status: "cancelled";
            cancellation: components["schemas"]["HotelCancellationResponseDto"];
            refund: components["schemas"]["HotelRefundResponseDto"] | null;
        };
        ReservationGuestDto: {
            _id: string;
            /** @description Current account name; absent if the account no longer exists */
            name?: string;
        };
        ModeratorReservationDto: {
            _id: string;
            /** @description Assigned on confirmation (HTL-17) */
            reference?: string;
            guest: components["schemas"]["ReservationGuestDto"];
            /** @example 2027-03-10 */
            checkInDate: string;
            /** @example 2027-03-12 */
            checkOutDate: string;
            /** @enum {string} */
            status: "pending_payment" | "confirmed" | "completed" | "expired" | "cancelled";
        };
        ModeratorReservationsPageDto: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
            items: components["schemas"]["ModeratorReservationDto"][];
        };
        RoomNightStatusDto: {
            /** @example 2027-03-10 */
            date: string;
            /** @enum {string} */
            status: "available" | "booked" | "blocked";
            /** @description Present for a booked night, including an unpaid hold */
            reservationId?: string;
            /** @description Present for a booked night after confirmation; unpaid holds have no reference yet */
            reference?: string;
            /** @enum {string} */
            reason?: "blocked_range" | "inactive_room" | "outside_availability";
        };
        ModeratorRoomStatusDto: {
            _id: string;
            name: string;
            type: string;
            isActive: boolean;
            nights: components["schemas"]["RoomNightStatusDto"][];
        };
        ModeratorAvailabilityPageDto: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
            items: components["schemas"]["ModeratorRoomStatusDto"][];
        };
        CreateHotelReviewDto: {
            /** @example 5 */
            rating: number;
            text?: string;
        };
        HotelReviewResponseDto: {
            /**
             * @description Review ObjectId
             * @example 6553a1f0c2b4e8a9d0f1a2b3
             */
            _id: string;
            /** @example 5 */
            rating: number;
            text?: string;
            /** @description Whether moderation has hidden this review */
            isHidden: boolean;
            /** Format: date-time */
            createdAt: string;
        };
        UpdateHotelReviewDto: {
            rating?: number;
            text?: Record<string, never> | null;
        };
        HotelReviewListItemResponseDto: {
            /**
             * @description Review ObjectId
             * @example 6553a1f0c2b4e8a9d0f1a2b3
             */
            _id: string;
            /** @example 5 */
            rating: number;
            text?: string;
            /** @description Whether moderation has hidden this review */
            isHidden: boolean;
            /** Format: date-time */
            createdAt: string;
            /**
             * @description The author name; "Deleted user" when the account is deactivated (ACC-12)
             * @example Aisha Rawahi
             */
            authorName: string | null;
        };
        PaginatedHotelReviewsResponseDto: {
            items: components["schemas"]["HotelReviewListItemResponseDto"][];
            page: number;
            limit: number;
            total: number;
            totalPages: number;
        };
        CreateReportDto: {
            /**
             * @description Type of content being reported
             * @example post
             * @enum {string}
             */
            targetType: "post" | "comment" | "review" | "itinerary";
            /**
             * @description Mongo ObjectId of the reported content item
             * @example 6736f0b2c5a1b2c3d4e5f610
             */
            targetId: string;
            /**
             * @description Reason for reporting the item (trimmed, 1–500 characters)
             * @example Contains spam links unrelated to travel.
             */
            reason: string;
        };
        ReportResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f620 */
            _id: string;
            /** @example 6736f0b2c5a1b2c3d4e5f601 */
            reporterId: string;
            /**
             * @example post
             * @enum {string}
             */
            targetType: "post" | "comment" | "review" | "itinerary";
            /** @example 6736f0b2c5a1b2c3d4e5f610 */
            targetId: string;
            /** @example Contains spam links unrelated to travel. */
            reason: string;
            /**
             * @example open
             * @enum {string}
             */
            status: "open" | "dismissed" | "content_hidden" | "content_deleted";
            /** @example 6736f0b2c5a1b2c3d4e5f699 */
            resolvedBy?: string;
            /**
             * Format: date-time
             * @example 2026-11-18T10:00:00.000Z
             */
            resolvedAt?: string;
            /**
             * Format: date-time
             * @example 2026-11-18T09:00:00.000Z
             */
            createdAt: string;
            /**
             * Format: date-time
             * @example 2026-11-18T09:00:00.000Z
             */
            updatedAt: string;
        };
        CreateItineraryDto: {
            /** @example Egypt in a week */
            title: string;
            /**
             * @description Country codes from the reference dataset; no duplicates.
             * @example [
             *       "EG"
             *     ]
             */
            countryCodes: string[];
            /**
             * Format: date
             * @description Calendar date, `YYYY-MM-DD`.
             * @example 2027-04-01
             */
            startDate: string;
        };
        ActivityCostResponseDto: {
            /** @example 2000 */
            amountMinor: number;
            /** @example EGP */
            currency: string;
        };
        ActivityImageResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f601 */
            _id: string;
            /** @example cairo-123.jpg */
            key: string;
            /** @example /uploads/cairo-123.jpg */
            url: string;
        };
        ActivityResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f605 */
            _id: string;
            /** @example Pyramids of Giza */
            name: string;
            /** @example Guided tour */
            description?: string;
            /** @example 09:30 */
            time?: string;
            cost?: components["schemas"]["ActivityCostResponseDto"];
            images: components["schemas"]["ActivityImageResponseDto"][];
            /** @example att-1 */
            attractionId?: string;
        };
        BudgetEntryResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f606 */
            _id: string;
            /**
             * @example food
             * @enum {string}
             */
            category: "food" | "accommodation" | "in_city_transport" | "activities";
            /** @example 1500 */
            amountMinor: number;
            /** @example EGP */
            currency: string;
            /** @example Lunch */
            note?: string;
        };
        BookingCostResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f608 */
            _id: string;
            /** @enum {string} */
            bookingType: "flight" | "hotel";
            /** @description Owner-only; omitted publicly and on cloned costs */
            bookingId?: string;
            /** @example 12345 */
            amountMinor: number;
            /** @example USD */
            currency: string;
        };
        ItineraryDayResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f604 */
            _id: string;
            /** @example 1 */
            dayNumber: number;
            /**
             * Format: date
             * @example 2027-04-01
             */
            date: string;
            /** @example cairo */
            cityId: string;
            /** @example Arrival day */
            notes?: string;
            activities: components["schemas"]["ActivityResponseDto"][];
            budgetEntries: components["schemas"]["BudgetEntryResponseDto"][];
            /** @description ITN-27 price snapshots; omitted when empty */
            bookings?: components["schemas"]["BookingCostResponseDto"][];
        };
        CityGroupResponseDto: {
            /** @example cairo */
            cityId: string;
            /** @example 1 */
            fromDay: number;
            /** @example 2 */
            toDay: number;
            /** @example 2 */
            dayCount: number;
            /**
             * Format: date
             * @example 2027-04-01
             */
            checkIn: string;
            /**
             * Format: date
             * @example 2027-04-03
             */
            checkOut: string;
        };
        TransportCostResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f607 */
            _id: string;
            /** @example 6736f0b2c5a1b2c3d4e5f604 */
            dayId: string;
            /**
             * @example train
             * @enum {string}
             */
            mode: "flight" | "train" | "bus" | "car" | "ferry" | "other";
            /** @example cairo */
            fromCityId: string;
            /** @example luxor */
            toCityId: string;
            /** @example 30000 */
            amountMinor: number;
            /** @example EGP */
            currency: string;
        };
        ClonedFromResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f602 */
            itineraryId: string;
            /** @example 6736f0b2c5a1b2c3d4e5f603 */
            authorId: string;
        };
        ItineraryDetailResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f602 */
            _id: string;
            /** @example 6736f0b2c5a1b2c3d4e5f603 */
            ownerId: string;
            /** @example Egypt in a week */
            title: string;
            /**
             * @example [
             *       "EG"
             *     ]
             */
            countryCodes: string[];
            /**
             * Format: date
             * @example 2027-04-01
             */
            startDate: string;
            /**
             * @description `days.length` (ITN-05).
             * @example 0
             */
            dayCount: number;
            /**
             * @example private
             * @enum {string}
             */
            visibility: "private" | "public";
            /**
             * Format: date-time
             * @example 2026-11-17T12:00:00.000Z
             */
            createdAt: string;
            /**
             * Format: date-time
             * @example 2026-11-17T12:00:00.000Z
             */
            updatedAt: string;
            days: components["schemas"]["ItineraryDayResponseDto"][];
            cityGroups: components["schemas"]["CityGroupResponseDto"][];
            transportCosts: components["schemas"]["TransportCostResponseDto"][];
            /** @example false */
            isHidden: boolean;
            /** @example false */
            authorDeactivated: boolean;
            clonedFrom?: components["schemas"]["ClonedFromResponseDto"];
        };
        ItineraryResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f602 */
            _id: string;
            /** @example 6736f0b2c5a1b2c3d4e5f603 */
            ownerId: string;
            /** @example Egypt in a week */
            title: string;
            /**
             * @example [
             *       "EG"
             *     ]
             */
            countryCodes: string[];
            /**
             * Format: date
             * @example 2027-04-01
             */
            startDate: string;
            /**
             * @description `days.length` (ITN-05).
             * @example 0
             */
            dayCount: number;
            /**
             * @example private
             * @enum {string}
             */
            visibility: "private" | "public";
            /**
             * Format: date-time
             * @example 2026-11-17T12:00:00.000Z
             */
            createdAt: string;
            /**
             * Format: date-time
             * @example 2026-11-17T12:00:00.000Z
             */
            updatedAt: string;
        };
        PaginatedItinerariesResponseDto: {
            items: components["schemas"]["ItineraryResponseDto"][];
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 1 */
            total: number;
            /** @example 1 */
            totalPages: number;
        };
        PublicItinerarySearchItemResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f610 */
            _id: string;
            /** @example 6736f0b2c5a1b2c3d4e5f603 */
            ownerId: string;
            /** @example Classic Nile & Red Sea */
            title: string;
            /**
             * @example [
             *       "EG"
             *     ]
             */
            countryCodes: string[];
            /**
             * Format: date
             * @example 2026-12-01
             */
            startDate: string;
            /** @example 5 */
            dayCount: number;
            /**
             * @example [
             *       "cairo",
             *       "luxor"
             *     ]
             */
            cityIds: string[];
            /**
             * Format: date-time
             * @example 2026-11-15T12:00:00.000Z
             */
            updatedAt: string;
        };
        PaginatedPublicItinerarySearchResponseDto: {
            items: components["schemas"]["PublicItinerarySearchItemResponseDto"][];
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 1 */
            total: number;
            /** @example 1 */
            totalPages: number;
        };
        MoneyResponseDto: {
            /**
             * @description Integer minor units.
             * @example 12550
             */
            amountMinor: number;
            /** @example EGP */
            currency: string;
        };
        BudgetCategoryTotalsDto: {
            food: components["schemas"]["MoneyResponseDto"];
            accommodation: components["schemas"]["MoneyResponseDto"];
            in_city_transport: components["schemas"]["MoneyResponseDto"];
            activities: components["schemas"]["MoneyResponseDto"];
            intercity_transport: components["schemas"]["MoneyResponseDto"];
        };
        BudgetDaySummaryResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f604 */
            dayId: string;
            /** @example 1 */
            dayNumber: number;
            /**
             * Format: date
             * @example 2027-04-01
             */
            date: string;
            /** @example cairo */
            cityId: string;
            total: components["schemas"]["MoneyResponseDto"];
            byCategory: components["schemas"]["BudgetCategoryTotalsDto"];
        };
        BudgetCityGroupSummaryResponseDto: {
            /** @example cairo */
            cityId: string;
            /** @example 1 */
            fromDay: number;
            /** @example 2 */
            toDay: number;
            /** @example 2 */
            dayCount: number;
            /**
             * Format: date
             * @example 2027-04-01
             */
            checkIn: string;
            /**
             * Format: date
             * @example 2027-04-03
             */
            checkOut: string;
            total: components["schemas"]["MoneyResponseDto"];
        };
        BudgetSummaryResponseDto: {
            /**
             * @description The viewer's ACC-09 preferred currency.
             * @example EGP
             */
            displayCurrency: string;
            /**
             * Format: date
             * @description UTC date of the cached exchange rates used.
             * @example 2026-11-01
             */
            rateDate: string;
            total: components["schemas"]["MoneyResponseDto"];
            byCategory: components["schemas"]["BudgetCategoryTotalsDto"];
            byDay: components["schemas"]["BudgetDaySummaryResponseDto"][];
            byCityGroup: components["schemas"]["BudgetCityGroupSummaryResponseDto"][];
        };
        PublicItineraryDetailResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f610 */
            _id: string;
            /** @example 6736f0b2c5a1b2c3d4e5f603 */
            ownerId: string;
            /**
             * @description The author name; null when the account cannot be found.
             * @example Aisha Rawahi
             */
            authorName: string | null;
            /** @example Classic Nile & Red Sea */
            title: string;
            /**
             * @example [
             *       "EG"
             *     ]
             */
            countryCodes: string[];
            /**
             * Format: date
             * @example 2026-12-01
             */
            startDate: string;
            /** @example 5 */
            dayCount: number;
            /**
             * @example [
             *       "cairo",
             *       "luxor"
             *     ]
             */
            cityIds: string[];
            /**
             * Format: date-time
             * @example 2026-11-15T12:00:00.000Z
             */
            updatedAt: string;
            days: components["schemas"]["ItineraryDayResponseDto"][];
            cityGroups: components["schemas"]["CityGroupResponseDto"][];
            transportCosts: components["schemas"]["TransportCostResponseDto"][];
            clonedFrom?: components["schemas"]["ClonedFromResponseDto"];
            /** @description In the platform currency; null when exchange rates are unavailable. */
            budget: components["schemas"]["BudgetSummaryResponseDto"] | null;
        };
        LinkItineraryBookingDto: {
            /**
             * @description A day of this itinerary
             * @example 6736f0b2c5a1b2c3d4e5f604
             */
            dayId: string;
            /**
             * @example flight
             * @enum {string}
             */
            bookingType: "flight" | "hotel";
            /**
             * @description An owned confirmed or completed booking
             * @example 6736f0b2c5a1b2c3d4e5f607
             */
            bookingId: string;
        };
        CreateBudgetEntryDto: {
            /**
             * @example food
             * @enum {string}
             */
            category: "food" | "accommodation" | "in_city_transport" | "activities";
            /** @example 1500 */
            amountMinor: number;
            /** @example EGP */
            currency: string;
            /** @example Lunch */
            note?: string;
        };
        UpdateItineraryDto: {
            /** @example Egypt in a week */
            title?: string;
            /**
             * @description Country codes from the reference dataset; no duplicates.
             * @example [
             *       "EG"
             *     ]
             */
            countryCodes?: string[];
            /**
             * Format: date
             * @description Calendar date, `YYYY-MM-DD`.
             * @example 2027-04-01
             */
            startDate?: string;
            /**
             * @description ITN-20: `public` exposes the itinerary in shared lists, read-only to others; `private` is the default.
             * @example public
             * @enum {string}
             */
            visibility?: "private" | "public";
        };
        CreateTransportCostDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f604 */
            dayId: string;
            /**
             * @example train
             * @enum {string}
             */
            mode: "flight" | "train" | "bus" | "car" | "ferry" | "other";
            /** @example cairo */
            fromCityId: string;
            /** @example dubai */
            toCityId: string;
            /** @example 30000 */
            amountMinor: number;
            /** @example EGP */
            currency: string;
        };
        CreateDayDto: {
            /**
             * @description City ID from the reference dataset (GEN-12).
             * @example cairo
             */
            cityId: string;
            /**
             * @description Kept as sent, spaces included.
             * @example Arrival day
             */
            notes?: string;
        };
        ReorderDaysDto: {
            /**
             * @description Every current day ID, exactly once, in the new order. Days appended after the client loaded the itinerary may be omitted; they stay at the end.
             * @example [
             *       "6736f0b2c5a1b2c3d4e5f604",
             *       "6736f0b2c5a1b2c3d4e5f608",
             *       "6736f0b2c5a1b2c3d4e5f609"
             *     ]
             */
            dayIds: string[];
        };
        UpdateDayDto: {
            /**
             * @description City ID from the reference dataset (GEN-12).
             * @example cairo
             */
            cityId?: string;
            /**
             * @description Kept as sent, spaces included.
             * @example Arrival day
             */
            notes?: string;
        };
        ActivityCostDto: {
            /** @example 2000 */
            amountMinor: number;
            /** @example EGP */
            currency: string;
        };
        AddActivityDto: {
            /**
             * @description Activity name (trimmed, required).
             * @example Pyramids of Giza
             */
            name: string;
            /**
             * @description Optional activity description.
             * @example Guided tour of the pyramids
             */
            description?: string;
            /**
             * @description Optional time in HH:mm format.
             * @example 09:30
             */
            time?: string;
            /** @description Optional integer minor-unit amount and supported currency. */
            cost?: components["schemas"]["ActivityCostDto"];
        };
        UpdateActivityDto: {
            /**
             * @description Activity name (trimmed, required).
             * @example Pyramids of Giza
             */
            name?: string;
            /**
             * @description Optional activity description.
             * @example Guided tour of the pyramids
             */
            description?: string;
            /**
             * @description Optional time in HH:mm format.
             * @example 09:30
             */
            time?: string;
            /** @description Optional integer minor-unit amount and supported currency. */
            cost?: components["schemas"]["ActivityCostDto"];
        };
        UpdateTransportCostDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f604 */
            dayId?: string;
            /**
             * @example train
             * @enum {string}
             */
            mode?: "flight" | "train" | "bus" | "car" | "ferry" | "other";
            /** @example cairo */
            fromCityId?: string;
            /** @example dubai */
            toCityId?: string;
            /** @example 30000 */
            amountMinor?: number;
            /** @example EGP */
            currency?: string;
        };
        UpdateBudgetEntryDto: {
            /**
             * @example food
             * @enum {string}
             */
            category?: "food" | "accommodation" | "in_city_transport" | "activities";
            /** @example 1500 */
            amountMinor?: number;
            /** @example EGP */
            currency?: string;
            /** @example Lunch */
            note?: string;
        };
        ExchangeRatesResponseDto: {
            /**
             * @description Every rate is per 1 unit of this currency
             * @example USD
             */
            base: string;
            /**
             * @description UTC date of the rates
             * @example 2026-11-19
             */
            rateDate: string;
            /** @example 2026-11-19T00:05:01.123Z */
            fetchedAt: string;
            /** @example fxratesapi */
            source: string;
            /**
             * @example {
             *       "USD": 1,
             *       "EGP": 50.12
             *     }
             */
            rates: {
                [key: string]: number;
            };
        };
        CreatePostDto: {
            /** @example Three days in Cairo */
            title: string;
            /** @example Start at the pyramids early in the morning. */
            body: string;
            /**
             * @example draft
             * @enum {string}
             */
            status: "draft" | "published";
            /**
             * @description Optional tags (0–5 tags, each 1–30 characters after trimming; normalised to lowercase and deduplicated)
             * @example [
             *       "egypt",
             *       "cairo"
             *     ]
             */
            tags?: string[];
        };
        PostImageResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f601 */
            _id: string;
            /** @example cairo-123.jpg */
            key: string;
            /** @example /uploads/cairo-123.jpg */
            url: string;
        };
        PostResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f602 */
            _id: string;
            /** @example 6736f0b2c5a1b2c3d4e5f603 */
            authorId: string;
            /** @example Three days in Cairo */
            title: string;
            /** @example Start at the pyramids early in the morning. */
            body: string;
            /** @example [] */
            tags: string[];
            images: components["schemas"]["PostImageResponseDto"][];
            /**
             * @example draft
             * @enum {string}
             */
            status: "draft" | "published";
            /**
             * Format: date-time
             * @example 2026-11-15T12:00:00.000Z
             */
            publishedAt?: string;
            /** @example 0 */
            likeCount: number;
            /** @example 0 */
            commentCount: number;
            /** @example false */
            isHidden: boolean;
            /** @example false */
            authorDeactivated: boolean;
            /**
             * Format: date-time
             * @example 2026-11-15T12:00:00.000Z
             */
            createdAt: string;
            /**
             * Format: date-time
             * @example 2026-11-15T12:00:00.000Z
             */
            updatedAt: string;
        };
        PublishedPostResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f602 */
            _id: string;
            /** @example 6736f0b2c5a1b2c3d4e5f603 */
            authorId: string;
            /** @example Three days in Cairo */
            title: string;
            /** @example Start at the pyramids early in the morning. */
            body: string;
            /** @example [] */
            tags: string[];
            images: components["schemas"]["PostImageResponseDto"][];
            /**
             * @example draft
             * @enum {string}
             */
            status: "draft" | "published";
            /**
             * Format: date-time
             * @example 2026-11-15T12:00:00.000Z
             */
            publishedAt?: string;
            /** @example 0 */
            likeCount: number;
            /** @example 0 */
            commentCount: number;
            /** @example false */
            isHidden: boolean;
            /** @example false */
            authorDeactivated: boolean;
            /**
             * Format: date-time
             * @example 2026-11-15T12:00:00.000Z
             */
            createdAt: string;
            /**
             * Format: date-time
             * @example 2026-11-15T12:00:00.000Z
             */
            updatedAt: string;
            /** @example Aisha Rawahi */
            authorName: string | null;
            /**
             * @description Plain-text excerpt (~200 characters) of the post body (BLG-09)
             * @example Start at the pyramids early in the morning.
             */
            excerpt: string;
        };
        PaginatedPublishedPostsResponseDto: {
            items: components["schemas"]["PublishedPostResponseDto"][];
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 1 */
            total: number;
            /** @example 1 */
            totalPages: number;
        };
        PaginatedPostResponseDto: {
            items: components["schemas"]["PostResponseDto"][];
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 1 */
            total: number;
            /** @example 1 */
            totalPages: number;
        };
        PostDetailResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f602 */
            _id: string;
            /** @example 6736f0b2c5a1b2c3d4e5f603 */
            authorId: string;
            /** @example Three days in Cairo */
            title: string;
            /** @example Start at the pyramids early in the morning. */
            body: string;
            /** @example [] */
            tags: string[];
            images: components["schemas"]["PostImageResponseDto"][];
            /**
             * @example draft
             * @enum {string}
             */
            status: "draft" | "published";
            /**
             * Format: date-time
             * @example 2026-11-15T12:00:00.000Z
             */
            publishedAt?: string;
            /** @example 0 */
            likeCount: number;
            /** @example 0 */
            commentCount: number;
            /** @example false */
            isHidden: boolean;
            /** @example false */
            authorDeactivated: boolean;
            /**
             * Format: date-time
             * @example 2026-11-15T12:00:00.000Z
             */
            createdAt: string;
            /**
             * Format: date-time
             * @example 2026-11-15T12:00:00.000Z
             */
            updatedAt: string;
            /** @example Aisha Rawahi */
            authorName: string | null;
            /**
             * @description Plain-text excerpt (~200 characters) of the post body (BLG-09)
             * @example Start at the pyramids early in the morning.
             */
            excerpt: string;
        };
        UpdatePostDto: {
            /** @example Three days in Cairo */
            title?: string;
            /** @example Start at the pyramids early in the morning. */
            body?: string;
            /**
             * @example draft
             * @enum {string}
             */
            status?: "draft" | "published";
            /**
             * @description Optional tags (0–5 tags, each 1–30 characters after trimming; normalised to lowercase and deduplicated)
             * @example [
             *       "egypt",
             *       "cairo"
             *     ]
             */
            tags?: string[];
        };
        CommentResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f604 */
            _id: string;
            /** @example 6736f0b2c5a1b2c3d4e5f602 */
            postId: string;
            /** @example 6736f0b2c5a1b2c3d4e5f603 */
            authorId: string;
            /** @example Aisha Rawahi */
            authorName: string | null;
            /** @example Great tips for Siwa! */
            body: string;
            /** @example false */
            isHidden: boolean;
            /**
             * Format: date-time
             * @example 2026-11-15T12:00:00.000Z
             */
            createdAt: string;
            /**
             * Format: date-time
             * @example 2026-11-15T12:00:00.000Z
             */
            updatedAt: string;
        };
        PaginatedCommentsResponseDto: {
            items: components["schemas"]["CommentResponseDto"][];
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 1 */
            total: number;
            /** @example 1 */
            totalPages: number;
        };
        CreateCommentDto: {
            /** @example Great tips for visiting Siwa Oasis! */
            body: string;
        };
        UpdateCommentDto: {
            /** @example Great tips for visiting Siwa Oasis! */
            body: string;
        };
        PostLikeResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f602 */
            postId: string;
            /** @example 1 */
            likeCount: number;
            /** @example true */
            liked: boolean;
        };
        Object: Record<string, never>;
        PublicItinerarySummaryResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f610 */
            id: string;
            /** @example 6736f0b2c5a1b2c3d4e5f603 */
            ownerId: string;
            /** @example Classic Nile & Red Sea */
            title: string;
            /**
             * @example [
             *       "EG"
             *     ]
             */
            countryCodes: string[];
            /**
             * Format: date-time
             * @example 2026-12-01T00:00:00.000Z
             */
            startDate: string;
            /** @example 5 */
            dayCount: number;
            /**
             * @example [
             *       "cairo",
             *       "luxor"
             *     ]
             */
            cityIds: string[];
            /**
             * Format: date-time
             * @example 2026-11-15T12:00:00.000Z
             */
            updatedAt: string;
        };
        PaginatedPublicItinerariesResponseDto: {
            items: components["schemas"]["PublicItinerarySummaryResponseDto"][];
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 1 */
            total: number;
            /** @example 1 */
            totalPages: number;
        };
        AuthorPageResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f603 */
            id: string;
            /** @example Aisha Rawahi */
            name: string;
            /**
             * Format: date-time
             * @example 2026-10-01T09:00:00.000Z
             */
            createdAt: string;
            posts: components["schemas"]["PaginatedPublishedPostsResponseDto"];
            itineraries: components["schemas"]["PaginatedPublicItinerariesResponseDto"];
        };
        FavouriteHotelSummaryDto: {
            /** @example Nile View Hotel */
            name: string;
            /** @example cairo */
            cityId: string;
            /** @example EG */
            countryCode: string;
        };
        FavouriteItinerarySummaryDto: {
            /** @example Cairo Weekend */
            title: string;
            /** @example Aisha */
            authorName?: string | null;
            /** @example 3 */
            dayCount: number;
        };
        SaveFavouriteDto: {
            /**
             * @example hotel
             * @enum {string}
             */
            targetType: "hotel" | "itinerary";
            /** @example 6736f0b2c5a1b2c3d4e5f601 */
            targetId: string;
        };
        FavouriteItemResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f610 */
            _id: string;
            /**
             * @example hotel
             * @enum {string}
             */
            targetType: "hotel" | "itinerary";
            /** @example 6736f0b2c5a1b2c3d4e5f601 */
            targetId: string;
            /**
             * Format: date-time
             * @example 2026-12-01T10:00:00.000Z
             */
            savedAt: string;
            /** @example true */
            available: boolean;
            summary?: (components["schemas"]["FavouriteHotelSummaryDto"] | components["schemas"]["FavouriteItinerarySummaryDto"]) | null;
        };
        PaginatedFavouritesResponseDto: {
            items: components["schemas"]["FavouriteItemResponseDto"][];
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 1 */
            total: number;
            /** @example 1 */
            totalPages: number;
        };
        AdminBookingResponseDto: {
            /**
             * @example flight
             * @enum {string}
             */
            bookingType: "flight" | "hotel";
            /** @example 6736f0b2c5a1b2c3d4e5f610 */
            bookingId: string;
            /**
             * @description Set only once the booking is confirmed
             * @example FBABC123
             */
            reference?: string;
            /** @example 6736f0b2c5a1b2c3d4e5f603 */
            userId: string;
            /** @example 6736f0b2c5a1b2c3d4e5f620 */
            providerId: string;
            /**
             * Format: date-time
             * @example 2026-12-01T08:00:00.000Z
             */
            startAt: string;
            /**
             * Format: date-time
             * @example 2026-12-08T08:00:00.000Z
             */
            endAt: string;
            /** @example 25000 */
            totalMinor: number;
            /** @example USD */
            currency: string;
            /**
             * @example confirmed
             * @enum {string}
             */
            status: "pending_payment" | "confirmed" | "completed" | "expired" | "cancelled";
            /**
             * Format: date-time
             * @example 2026-11-15T12:00:00.000Z
             */
            createdAt: string;
        };
        PaginatedAdminBookingsResponseDto: {
            items: components["schemas"]["AdminBookingResponseDto"][];
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 1 */
            total: number;
            /** @example 1 */
            totalPages: number;
        };
        AuditLogTargetDto: {
            /** @example user */
            type: string;
            /** @example 6736f0b2c5a1b2c3d4e50001 */
            id: string;
        };
        AuditLogResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e50001 */
            _id: string;
            /** @example 6736f0b2c5a1b2c3d4e50002 */
            actorId: string;
            /** @enum {string} */
            action: "account_suspended" | "account_reactivated" | "moderator_created" | "password_reset" | "provider_deactivated" | "provider_reactivated" | "report_resolved" | "content_hidden" | "content_deleted";
            target: components["schemas"]["AuditLogTargetDto"];
            details?: {
                [key: string]: unknown;
            };
            /**
             * Format: date-time
             * @example 2026-11-19T12:00:00.000Z
             */
            createdAt: string;
        };
        PaginatedAuditLogsResponseDto: {
            items: components["schemas"]["AuditLogResponseDto"][];
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 1 */
            total: number;
            /** @example 1 */
            totalPages: number;
        };
        PaginatedReportsResponseDto: {
            items: components["schemas"]["ReportResponseDto"][];
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 1 */
            total: number;
            /** @example 1 */
            totalPages: number;
        };
        ResolveReportDto: {
            /**
             * @description Resolution action to apply to the report and its target item
             * @example hide
             * @enum {string}
             */
            action: "dismiss" | "hide" | "delete";
        };
        ModeratorAssignmentResponseDto: {
            /**
             * @example hotel
             * @enum {string}
             */
            providerType: "airline" | "hotel";
            /** @example 6736f0b2c5a1b2c3d4e5f601 */
            providerId: string;
        };
        AdminAccountResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f610 */
            id: string;
            /** @example Aisha Al Rawahi */
            name: string;
            /** @example aisha@example.com */
            email: string;
            /**
             * @example user
             * @enum {string}
             */
            role: "user" | "admin" | "airline_moderator" | "hotel_moderator";
            /**
             * @example active
             * @enum {string}
             */
            status: "active" | "suspended" | "deactivated";
            moderatorOf?: components["schemas"]["ModeratorAssignmentResponseDto"];
            /**
             * Format: date-time
             * @example 2026-11-15T12:00:00.000Z
             */
            createdAt: string;
        };
        PaginatedAdminAccountsResponseDto: {
            items: components["schemas"]["AdminAccountResponseDto"][];
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 1 */
            total: number;
            /** @example 1 */
            totalPages: number;
        };
        AdminProviderResponseDto: {
            /** @example 6736f0b2c5a1b2c3d4e5f601 */
            _id: string;
            /**
             * @example airline
             * @enum {string}
             */
            type: "airline" | "hotel";
            /** @example EgyptAir */
            name: string;
            /**
             * @example active
             * @enum {string}
             */
            status: "active" | "inactive";
            /** @example 2 */
            moderatorCount: number;
            /**
             * @description Present for airlines only
             * @example MS
             */
            code?: string;
            /**
             * @description Present for hotels only
             * @example cairo
             */
            cityId?: string;
            /**
             * @description Present for hotels only
             * @example EG
             */
            countryCode?: string;
        };
        PaginatedAdminProvidersResponseDto: {
            items: components["schemas"]["AdminProviderResponseDto"][];
            /** @example 1 */
            page: number;
            /** @example 10 */
            limit: number;
            /** @example 1 */
            total: number;
            /** @example 1 */
            totalPages: number;
        };
        CreateModeratorDto: {
            /** @example Nile Hotel Moderator */
            name: string;
            /** @example mod@nile.example */
            email: string;
            /**
             * @description Moderator role (airline_moderator or hotel_moderator)
             * @example hotel_moderator
             * @enum {string}
             */
            role: "airline_moderator" | "hotel_moderator";
            /**
             * @description ID of the assigned airline or hotel matching role
             * @example 6736f0b2c5a1b2c3d4e5f601
             */
            providerId: string;
            /**
             * @description Temporary password (at least 8 characters with at least one letter and one digit); must be changed on first login
             * @example Temp1234
             */
            temporaryPassword: string;
        };
        ResetUserPasswordDto: {
            /**
             * @description Temporary password (at least 8 characters with at least one letter and one digit); forces password change at next login and revokes sessions
             * @example Temp1234
             */
            temporaryPassword: string;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    AuthController_verifyEmail: {
        parameters: {
            query: {
                /** @description The single-use token from the verification email */
                token: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Email verified; booking is now allowed. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description INVALID_VERIFICATION_LINK: expired, replaced, used or invalid link; VALIDATION_FAILED: malformed token. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AuthController_resendVerification: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ResendVerificationDto"];
            };
        };
        responses: {
            /** @description Verification requested, if the account requires it. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description VALIDATION_FAILED: invalid email. */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AuthController_register: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RegisterDto"];
            };
        };
        responses: {
            /** @description Account created. The user is not logged in. ACC-02: verification email queued; verify before booking. */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AuthUserResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED: invalid email or name, password breaks the rule, or consent not given */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description EMAIL_TAKEN: email already registered */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AuthController_login: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LoginDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AuthUserResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED: email or password missing or malformed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description INVALID_CREDENTIALS: invalid email or password. ACCOUNT_LOCKED: 5 failed attempts in a row; the message says how many minutes are left */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description ACCOUNT_SUSPENDED: account suspended */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AuthController_refresh: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description New access_token cookie set. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description SESSION_EXPIRED: no, unknown, revoked, idle-expired or absolute-expired refresh token; both cookies are cleared (log in again) */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AuthController_logout: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Logged out; both cookies cleared. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AuthController_me: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MeDto"];
                };
            };
            /** @description NOT_AUTHENTICATED (no cookie), TOKEN_EXPIRED (refresh, then retry) or SESSION_EXPIRED (log in again) */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AuthController_changePassword: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ChangePasswordDto"];
            };
        };
        responses: {
            /** @description Password changed. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description VALIDATION_FAILED: current password wrong or missing, or the new password breaks the rule */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_AUTHENTICATED, TOKEN_EXPIRED (refresh, then retry) or SESSION_EXPIRED */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AuthController_forgotPassword: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ForgotPasswordDto"];
            };
        };
        responses: {
            /** @description Request accepted. A link is emailed only if an active account has this email. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description VALIDATION_FAILED: email missing or malformed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AuthController_resetPassword: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ResetPasswordDto"];
            };
        };
        responses: {
            /** @description Password reset. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description VALIDATION_FAILED: on token when the link is unknown, expired (30 minutes), already used or replaced by a newer request; on newPassword when it breaks the password rule */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    UsersController_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProfileDto"];
                };
            };
            /** @description NOT_AUTHENTICATED (no cookie), TOKEN_EXPIRED (refresh, then retry) or SESSION_EXPIRED (log in again) */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description PASSWORD_CHANGE_REQUIRED: change the password first */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    UsersController_deactivate: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DeactivateAccountDto"];
            };
        };
        responses: {
            /** @description Account deactivated; logged out everywhere. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description VALIDATION_FAILED: confirm is missing or not true */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_AUTHENTICATED (no cookie), TOKEN_EXPIRED (refresh, then retry) or SESSION_EXPIRED (log in again) */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORBIDDEN_ROLE: only registered users (role user) can deactivate themselves. PASSWORD_CHANGE_REQUIRED: change the password first */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description ACTIVE_BOOKINGS_EXIST: the user has upcoming confirmed bookings. INVALID_STATUS_TRANSITION: the account is no longer active */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    UsersController_update: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateProfileDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProfileDto"];
                };
            };
            /** @description VALIDATION_FAILED: invalid name or phone, or a field that cannot be edited; UNSUPPORTED_CURRENCY: preferredCurrency is not a supported currency */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_AUTHENTICATED (no cookie), TOKEN_EXPIRED (refresh, then retry) or SESSION_EXPIRED (log in again) */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description PASSWORD_CHANGE_REQUIRED: change the password first */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    NotificationsController_list: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedNotificationsResponseDto"];
                };
            };
            /** @description Validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    NotificationsController_unreadCount: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UnreadCountResponseDto"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    NotificationsController_readAll: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReadAllResponseDto"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    NotificationsController_markRead: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NotificationResponseDto"];
                };
            };
            /** @description Malformed notification id */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Notification not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HealthController_check: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ReferenceDataController_countries: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
                /** @description Part of the name */
                q?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedCountriesResponseDto"];
                };
            };
            /** @description Invalid query parameters */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ReferenceDataController_cities: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
                /** @description Part of the name */
                q?: string;
                /** @description Country code (any case) */
                countryCode?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedCitiesResponseDto"];
                };
            };
            /** @description Invalid query parameters */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ReferenceDataController_airports: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
                /** @description Part of the name */
                q?: string;
                /** @description Country code (any case) */
                countryCode?: string;
                cityId?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedAirportsResponseDto"];
                };
            };
            /** @description Invalid query parameters */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ReferenceDataController_currencies: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedCurrenciesResponseDto"];
                };
            };
            /** @description Invalid query parameters */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ReferenceDataController_attractions: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
                /** @description Part of the name */
                q?: string;
                cityId?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedAttractionsResponseDto"];
                };
            };
            /** @description Invalid query parameters */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FlightsController_search: {
        parameters: {
            query: {
                from: string;
                to: string;
                date: string;
                adults: number;
                children: number;
                infants: number;
                cabinClass?: "economy" | "premium_economy" | "business" | "first";
                minPriceMinor?: number;
                maxPriceMinor?: number;
                sortBy: "price" | "duration" | "departure";
                returnDate?: string;
                page?: number;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description One-way: a page of flights. Round trip (returnDate given): { outbound, inbound } pages */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedFlightSearchResponseDto"] | components["schemas"]["RoundTripFlightSearchResponseDto"];
                };
            };
            /** @description Invalid search criteria */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication or a live session required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Airline moderator role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FlightsController_getDetails: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FlightDetailsResponseDto"];
                };
            };
            /** @description Invalid flight ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication or a live session required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Airline moderator role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Flight or airline not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FlightsController_updateFlight: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateFlightDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FlightResponseDto"];
                };
            };
            /** @description Invalid airport or local time */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication or a live session required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Airline moderator role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Flight not found or not assigned to this moderator */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Flight is not scheduled or airports are already locked */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FlightsController_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateFlightDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FlightResponseDto"];
                };
            };
            /** @description Invalid flight or local time */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication or a live session required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Airline moderator role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Airline not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Flight number already exists on this local date */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FlightsController_addCabin: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AddFlightCabinDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FlightResponseDto"];
                };
            };
            /** @description Invalid flight ID or cabin fields */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication or a live session required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Airline moderator role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Flight not found or not assigned to this moderator */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Cabin class already exists or flight is not scheduled */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FlightsController_updateCabin: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                cabinId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateFlightCabinDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FlightResponseDto"];
                };
            };
            /** @description Invalid cabin edit */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication or a live session required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Airline moderator role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Flight or cabin not found or not assigned to this moderator */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Flight or capacity cannot be changed */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FlightsController_cancel: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Flight ObjectId */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Flight cancelled */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Invalid flight ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication or a live session required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Airline moderator role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Flight not found or not assigned to this moderator */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Only a scheduled flight can be cancelled */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FlightsController_listAirlineFlights: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedFlightsResponseDto"];
                };
            };
            /** @description Invalid airline ID or pagination */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication or a live session required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Airline moderator role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Airline not found or not assigned to this moderator */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AirlinesController_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateAirlineDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AirlineResponseDto"];
                };
            };
            /** @description Invalid airline profile */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Admin role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AirlinesController_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AirlineResponseDto"];
                };
            };
            /** @description Invalid airline ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Airline not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AirlinesController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateAirlineDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AirlineResponseDto"];
                };
            };
            /** @description Invalid airline ID or profile */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Airline moderator role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Airline not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AirlinesController_updateBaggagePolicy: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateAirlineBaggagePolicyDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AirlineResponseDto"];
                };
            };
            /** @description Invalid airline ID or baggage policy */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Airline moderator role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Airline not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AirlinesController_updateCancellationPolicy: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateAirlineCancellationPolicyDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AirlineResponseDto"];
                };
            };
            /** @description Invalid airline ID or cancellation tiers */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Airline moderator role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Airline not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AirlinesController_updateLogo: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": {
                    /** Format: binary */
                    file: string;
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AirlineResponseDto"];
                };
            };
            /** @description Invalid airline ID or logo */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Airline moderator role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Airline not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    SeatSelectionController_getSeatMap: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FlightSeatMapResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED: malformed flight ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: no such flight */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FlightBookingsController_listMine: {
        parameters: {
            query: {
                page?: number;
                limit?: number;
                group: "upcoming" | "pending" | "past" | "cancelled";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedMyFlightBookingsResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED: group, page or limit is invalid */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FlightBookingsController_quote: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FlightQuoteRequestDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FlightQuoteResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED, with field details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description SEATS_UNAVAILABLE */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FlightBookingsController_hold: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FlightQuoteRequestDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FlightHoldResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED, with field details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORBIDDEN_ROLE: users only; EMAIL_NOT_VERIFIED: verify email before booking (ACC-02) */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description SEATS_UNAVAILABLE */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FlightBookingsController_getMine: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MyFlightBookingResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED: malformed booking ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: no such booking, or another user’s */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FlightBookingsController_eTicket: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The e-ticket as a downloadable PDF */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/pdf": string;
                };
            };
            /** @description VALIDATION_FAILED: malformed booking ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: no such booking, or another user’s */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description CONFLICT: the booking is not confirmed */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FlightBookingsController_refundPreview: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FlightRefundPreviewResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED: malformed booking ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORBIDDEN_ROLE: users only */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: no such booking, or another user’s */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description INVALID_STATUS_TRANSITION: not confirmed, or the first flight has departed */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FlightBookingsController_changePreview: {
        parameters: {
            query: {
                /** @description The segment to replace */
                direction: "outbound" | "return";
                /** @description The new flight, same route; the same cabin class is used */
                flightId: string;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FlightChangePreviewResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED: malformed ID or query, no such direction, or a new flight that is unknown, the same, on another route, without the cabin class, not bookable, or out of order with the other flight */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORBIDDEN_ROLE: users only */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: no such booking, or another user’s */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description INVALID_STATUS_TRANSITION: not confirmed, a change already waits for payment, or that flight has departed. SEATS_UNAVAILABLE: not enough seats on the new flight */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FlightBookingsController_changeFlight: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FlightChangeRequestDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChangedFlightBookingResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED: malformed ID or body, no such direction, or a new flight that is unknown, the same, on another route, without the cabin class, not bookable, or out of order with the other flight */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORBIDDEN_ROLE: users only */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: no such booking, or another user’s */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description INVALID_STATUS_TRANSITION: not confirmed, a change already waits for payment, or that flight has departed. SEATS_UNAVAILABLE: not enough seats on the new flight. CONCURRENT_CHANGE: the booking changed meanwhile */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FlightBookingsController_cancel: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CancelFlightBookingDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CancelledFlightBookingResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED: malformed booking ID, or the body is not an empty object */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORBIDDEN_ROLE: users only */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: no such booking, or another user’s */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description INVALID_STATUS_TRANSITION: not confirmed, or the first flight has departed */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FlightModeratorBookingsController_list: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FlightModeratorBookingsPageResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED: malformed flight ID, or pagination is invalid */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_AUTHENTICATED */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORBIDDEN_ROLE */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: missing flight or not assigned to this moderator */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FlightModeratorBookingsController_exportPassengers: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description CSV passenger list */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/csv": string;
                };
            };
            /** @description VALIDATION_FAILED: malformed flight ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_AUTHENTICATED */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORBIDDEN_ROLE */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: missing flight or not assigned to this moderator */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FlightSeatSelectionController_getBookingSeats: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BookingSeatResponseDto"][];
                };
            };
            /** @description VALIDATION_FAILED: malformed booking ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: no such booking, or another user’s */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FlightSeatSelectionController_selectSeat: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SelectSeatDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BookingSeatResponseDto"][];
                };
            };
            /** @description VALIDATION_FAILED: malformed body, flight or passenger not in the booking, an infant, or a seat not in the booked cabin */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: no such booking, or another user’s */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description SEATS_UNAVAILABLE: seat taken; INVALID_STATUS_TRANSITION: booking or flight no longer allows seat selection; CONCURRENT_CHANGE: the same passenger’s seat changed at the same time */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    PaymentsController_start: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreatePaymentDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaymentSessionResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORBIDDEN_ROLE: users only */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: no such booking of yours */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description HOLD_EXPIRED, POLICIES_NOT_ACCEPTED or INVALID_STATUS_TRANSITION */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    PaymentsController_webhook: {
        parameters: {
            query?: never;
            header: {
                "stripe-signature": string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WebhookAckResponseDto"];
                };
            };
            /** @description BAD_SIGNATURE */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    PaymentsController_retry: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaymentSessionResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED: malformed id */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORBIDDEN_ROLE: users only */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: not your payment */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description HOLD_EXPIRED, POLICIES_NOT_ACCEPTED or INVALID_STATUS_TRANSITION */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    PaymentsController_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaymentResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED: malformed id */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORBIDDEN_ROLE: users only */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: not your payment */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    PoliciesController_getPolicies: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                type: "flight" | "hotel";
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FlightPoliciesResponseDto"] | components["schemas"]["HotelPoliciesResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORBIDDEN_ROLE: users only */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: no such booking of yours */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    PoliciesController_accept: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                type: "flight" | "hotel";
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AcceptPoliciesDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PolicyAcceptanceResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED: the body must be exactly { accepted: true } */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORBIDDEN_ROLE: users only */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: no such booking of yours */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description HOLD_EXPIRED or INVALID_STATUS_TRANSITION */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    RefundsController_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RefundResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED: malformed id */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORBIDDEN_ROLE: users only */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: not your refund */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelsController_search: {
        parameters: {
            query: {
                page?: number;
                limit?: number;
                /** @description First night, inclusive; cannot be before today in UTC */
                checkIn: string;
                /** @description Checkout date, exclusive; must follow checkIn */
                checkOut: string;
                /** @description Supply cityId or countryCode; supplying both matches both */
                cityId?: string;
                countryCode?: string;
                guests: number;
                rooms?: number;
                /** @description Inclusive minimum cheapest qualifying nightly price in USD cents */
                minPrice?: number;
                /** @description Inclusive maximum cheapest qualifying nightly price in USD cents */
                maxPrice?: number;
                /** @description Minimum average guest rating; excludes unrated hotels */
                minRating?: number;
                sortBy?: "price" | "rating";
                /** @description Unrated hotels sort last in either direction */
                sortOrder?: "asc" | "desc";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedHotelSearchResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED: invalid search inputs, dates or price range */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication or a live session required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Wrong role or a password change is required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelsController_availableRooms: {
        parameters: {
            query: {
                page?: number;
                limit?: number;
                /** @description First night, inclusive; cannot be before today in UTC */
                checkIn: string;
                /** @description Checkout date, exclusive; must follow checkIn */
                checkOut: string;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedAvailableRoomsResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED: invalid ID, stay dates or pagination */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication or a live session required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Wrong role or a password change is required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: hotel does not exist */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelsController_details: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HotelProfileResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED: invalid hotel ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication or a live session required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Wrong role or a password change is required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: hotel does not exist */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelsController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateHotelDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HotelProfileResponseDto"];
                };
            };
            /** @description Invalid hotel ID, profile, or reference-data city */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication or a live session required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Wrong role or a password change is required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Hotel not found or not assigned to this moderator */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelsController_deleteRoom: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                roomId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The room and its blocks were deleted */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Invalid hotel or room ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication or a live session required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Wrong role or a password change is required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Hotel or room not found within this moderator assignment */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description ROOM_HAS_RESERVATIONS or ROOM_WAS_RESERVED: the room is retained */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelsController_patchRoom: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                roomId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PatchRoomDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RoomResponseDto"];
                };
            };
            /** @description Invalid ID or numeric room fields, an empty body, isActive other than false, or isActive combined with edits */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication or a live session required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Wrong role or a password change is required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Hotel or room not found, or not assigned to this moderator */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description ROOM_HAS_RESERVATIONS (deactivation only): reserved nights exist today or later */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelsController_addRoomAvailability: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                roomId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RoomAvailabilityDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RoomResponseDto"];
                };
            };
            /** @description Invalid ID, calendar dates or overlapping bookable ranges */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication or a live session required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Wrong role or a password change is required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Hotel or room not found, or not assigned to this moderator */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelsController_patchRoomAvailability: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                roomId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RoomAvailabilityOperationDto"];
            };
        };
        responses: {
            /** @description SET_RANGES returns the room; BLOCK and UNBLOCK return the block ID */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RoomResponseDto"] | components["schemas"]["RoomBlockResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED: invalid IDs, dates, operation fields, overlapping ranges, or a block longer than 365 inclusive nights */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication or a live session required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Wrong role or a password change is required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Hotel, room, or block not found, or not assigned to this moderator */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description AVAILABILITY_HAS_RESERVATIONS (SET_RANGES): a reservation night from today onward would be excluded · OVERLAPS_RESERVATION_OR_BLOCK (BLOCK): no part of the block is saved */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelsController_listRooms: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedRoomsResponseDto"];
                };
            };
            /** @description Invalid hotel ID or pagination */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication or a live session required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Wrong role or a password change is required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Hotel not found or not assigned to this moderator */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelsController_createRoom: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateRoomDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RoomResponseDto"];
                };
            };
            /** @description Invalid hotel ID or room fields */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication or a live session required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Wrong role or a password change is required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Hotel not found or not assigned to this moderator */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description CONFLICT: the room name already exists within this hotel */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelsController_updatePolicies: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateHotelPoliciesDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HotelProfileResponseDto"];
                };
            };
            /** @description Invalid ID, HH:mm times, or cancellation tiers (unique non-negative integer daysBefore and integer refundPercent from 0 to 100) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication or a live session required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Wrong role or a password change is required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Hotel not found or not assigned to this moderator */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelsController_addPhoto: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": {
                    /** Format: binary */
                    file: string;
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HotelProfileResponseDto"];
                };
            };
            /** @description Missing image, invalid ID, image is not a non-empty JPG/PNG, or LIMIT_EXCEEDED: the hotel already has five photos */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication or a live session required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Wrong role or a password change is required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Hotel not found or not assigned to this moderator */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description The image exceeds 5 MB */
            413: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelsController_removePhoto: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                photoId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The file and hotel photo reference were removed */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Invalid hotel or photo ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication or a live session required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Wrong role or a password change is required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Hotel or photo not found, or hotel is not assigned to this moderator */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelsController_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateHotelDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HotelProfileResponseDto"];
                };
            };
            /** @description Invalid profile or unknown reference-data city */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication or a live session required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Wrong role or a password change is required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelBookingsController_listMine: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
                /** @description Group filter (HTL-20, BE-02): upcoming, pending, past, or cancelled */
                group?: "upcoming" | "pending" | "past" | "cancelled";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedHotelReservationsResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED, with field details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelBookingsController_hold: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HotelHoldRequestDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HotelHoldResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED, with field details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORBIDDEN_ROLE: users only; EMAIL_NOT_VERIFIED: verify email before booking (ACC-02) */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description ROOMS_UNAVAILABLE */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelBookingsController_getMineById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Reservation ObjectId */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HotelReservationDetailResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelBookingsController_refundPreview: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Reservation ObjectId */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HotelRefundPreviewResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED: invalid reservation ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORBIDDEN_ROLE: users only */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: absent or not owned */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description INVALID_STATUS_TRANSITION: not confirmed or check-in has begun */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelBookingsController_cancel: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Reservation ObjectId */
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CancelHotelReservationDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CancelledHotelReservationResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED: invalid ID or nonempty body */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORBIDDEN_ROLE: users only */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: absent or not owned */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description INVALID_STATUS_TRANSITION: not confirmed or check-in has begun */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelModeratorController_listReservations: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ModeratorReservationsPageDto"];
                };
            };
            /** @description VALIDATION_FAILED, with field details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_AUTHENTICATED */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORBIDDEN_ROLE */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: missing hotel or not assigned to this moderator */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelModeratorController_availability: {
        parameters: {
            query: {
                page?: number;
                limit?: number;
                /** @description First night, inclusive (YYYY-MM-DD) */
                from: string;
                /** @description Last night, inclusive (YYYY-MM-DD); may equal from */
                to: string;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ModeratorAvailabilityPageDto"];
                };
            };
            /** @description VALIDATION_FAILED, with field details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_AUTHENTICATED */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORBIDDEN_ROLE */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: missing hotel or not assigned to this moderator */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelReviewsController_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateHotelReviewDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HotelReviewResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORBIDDEN_ROLE: users only */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: absent or not owned */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description ALREADY_REVIEWED or INVALID_STATUS_TRANSITION */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelReviewsController_delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description VALIDATION_FAILED */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORBIDDEN_ROLE: users only */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: absent or not owned */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelReviewsController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateHotelReviewDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HotelReviewResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORBIDDEN_ROLE: users only */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: absent or not owned */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    HotelReviewsController_listForHotel: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedHotelReviewsResponseDto"];
                };
            };
            /** @description VALIDATION_FAILED */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description NOT_FOUND: hotel does not exist */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ModerationController_createReport: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateReportDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReportResponseDto"];
                };
            };
            /** @description Validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Reported content item not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description User has already reported this content item */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ItinerariesController_listMine: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedItinerariesResponseDto"];
                };
            };
            /** @description Invalid pagination query */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ItinerariesController_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateItineraryDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ItineraryDetailResponseDto"];
                };
            };
            /** @description Validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ItinerariesController_searchPublic: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
                /** @description Case-insensitive keyword on title, country and city */
                q?: string;
                minDays?: number;
                maxDays?: number;
                countryCode?: string;
                cityId?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedPublicItinerarySearchResponseDto"];
                };
            };
            /** @description Invalid pagination query */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ItinerariesController_getPublic: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicItineraryDetailResponseDto"];
                };
            };
            /** @description Invalid itinerary ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Itinerary not found, private, hidden or by a deactivated author */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ItinerariesController_getBudgetSummary: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BudgetSummaryResponseDto"];
                };
            };
            /** @description Invalid itinerary ID or currency */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Itinerary not found or owned by another user */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ItinerariesController_linkBooking: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LinkItineraryBookingDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BookingCostResponseDto"];
                };
            };
            /** @description Invalid itinerary, day, booking ID or type */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Registered-user role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Itinerary, day or owned booking not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Booking already linked or not confirmed/completed */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ItinerariesController_addBudgetEntry: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                dayId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateBudgetEntryDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BudgetEntryResponseDto"];
                };
            };
            /** @description Invalid day, category, amount or currency */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Itinerary or day not found, or owned by another user */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ItinerariesController_getById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ItineraryDetailResponseDto"];
                };
            };
            /** @description Invalid itinerary ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Itinerary not found or owned by another user */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ItinerariesController_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Itinerary deleted */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Invalid itinerary ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Itinerary not found or owned by another user */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description CONCURRENT_CHANGE: days changed during image cleanup; retry deletion */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ItinerariesController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateItineraryDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ItineraryDetailResponseDto"];
                };
            };
            /** @description Invalid itinerary ID or body */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Itinerary not found or owned by another user */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ItinerariesController_clone: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ItineraryDetailResponseDto"];
                };
            };
            /** @description Invalid itinerary ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Itinerary not found or not publicly visible */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ItinerariesController_getFlightsForItinerary: {
        parameters: {
            query: {
                page?: number;
                limit?: number;
                /** @description Departure airport code (IATA) */
                origin: string;
                tripType?: "one_way" | "round_trip";
                adults?: number;
                children?: number;
                infants?: number;
                cabinClass?: "economy" | "premium_economy" | "business" | "first";
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description One-way: a page of flights. Round trip: { outbound, inbound } pages */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedFlightSearchResponseDto"] | components["schemas"]["RoundTripFlightSearchResponseDto"];
                };
            };
            /** @description Invalid itinerary ID or query */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Itinerary not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ItinerariesController_getHotelsForCityGroup: {
        parameters: {
            query: {
                page?: number;
                limit?: number;
                /** @description Zero-based index into the itinerary city groups (cityGroups array). */
                groupIndex: number;
                guests: number;
                rooms?: number;
                /** @description Inclusive minimum cheapest qualifying nightly price in USD cents */
                minPrice?: number;
                /** @description Inclusive maximum cheapest qualifying nightly price in USD cents */
                maxPrice?: number;
                /** @description Minimum average guest rating; excludes unrated hotels */
                minRating?: number;
                sortBy?: "price" | "rating";
                /** @description Unrated hotels sort last in either direction */
                sortOrder?: "asc" | "desc";
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedHotelSearchResponseDto"];
                };
            };
            /** @description Invalid itinerary ID or query */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Itinerary or city group not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ItinerariesController_exportPdf: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Downloadable, printable itinerary PDF */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/pdf": string;
                };
            };
            /** @description Invalid itinerary ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Itinerary not found or owned by another user */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ItinerariesController_deleteDay: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                dayId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Day deleted */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Invalid itinerary or day ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Itinerary or day not found, or owned by another user */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description CONCURRENT_CHANGE: day changed during image cleanup; retry deletion */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ItinerariesController_updateDay: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                dayId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateDayDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ItineraryDayResponseDto"];
                };
            };
            /** @description Invalid itinerary or day ID, city or notes */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Itinerary or day not found, or owned by another user */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ItinerariesController_addTransportCost: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateTransportCostDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TransportCostResponseDto"];
                };
            };
            /** @description Invalid transport cost or references */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Owned itinerary or day not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ItinerariesController_addDay: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateDayDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ItineraryDayResponseDto"];
                };
            };
            /** @description Invalid itinerary ID, city or notes */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Itinerary not found or owned by another user */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ItinerariesController_reorderDays: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReorderDaysDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ItineraryDetailResponseDto"];
                };
            };
            /** @description Invalid itinerary ID or day order */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Itinerary not found or owned by another user */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ItinerariesController_addActivity: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                dayId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AddActivityDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ItineraryDayResponseDto"];
                };
            };
            /** @description Invalid itinerary/day ID or activity payload */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Itinerary or day not found, or owned by another user */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ActivitiesController_delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Activity deleted */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Invalid activity ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Activity not found or owned by another user */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ActivitiesController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateActivityDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ActivityResponseDto"];
                };
            };
            /** @description Invalid activity ID or payload */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Activity not found or owned by another user */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ActivitiesController_addImage: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": {
                    /** Format: binary */
                    file: string;
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ItineraryDayResponseDto"];
                };
            };
            /** @description Missing/invalid image, invalid activity ID, or LIMIT_EXCEEDED: activity already has 5 images */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Activity not found or owned by another user */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Image exceeds 5 MB */
            413: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ActivitiesController_removeImage: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                imageId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Image removed from activity */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Invalid activity or image ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Activity or image not found, or owned by another user */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    TransportCostsController_delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Transport cost deleted */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Invalid transport cost ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Owned transport cost not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    TransportCostsController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateTransportCostDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TransportCostResponseDto"];
                };
            };
            /** @description Invalid transport cost or references */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Owned transport cost or day not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    BudgetsController_delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Budget entry deleted */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Invalid budget entry ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Owned budget entry not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    BudgetsController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateBudgetEntryDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BudgetEntryResponseDto"];
                };
            };
            /** @description Invalid category, amount, currency or note */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Owned budget entry not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FxController_latest: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ExchangeRatesResponseDto"];
                };
            };
            /** @description RATES_UNAVAILABLE: no rates fetched yet */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    BlogController_listPublished: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
                /** @description Filter published posts by normalised tag (trimmed, lowercased) */
                tag?: string;
                /** @description Search published posts by keyword in title, tags, or author name (BLG-09) */
                q?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedPublishedPostsResponseDto"];
                };
            };
            /** @description Invalid query parameters */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    BlogController_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreatePostDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PostResponseDto"];
                };
            };
            /** @description Validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    BlogController_listMine: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedPostResponseDto"];
                };
            };
            /** @description Invalid pagination query */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    BlogController_getById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PostDetailResponseDto"];
                };
            };
            /** @description Invalid post ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Post not found or not publicly visible */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    BlogController_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Post deleted */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Invalid post ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Post not found or owned by another user */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    BlogController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdatePostDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PostResponseDto"];
                };
            };
            /** @description Invalid post ID or body */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Post not found or owned by another user */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    BlogController_listComments: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedCommentsResponseDto"];
                };
            };
            /** @description Invalid post ID or pagination query */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Post not found or not publicly visible */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    BlogController_createComment: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateCommentDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CommentResponseDto"];
                };
            };
            /** @description Invalid post ID or comment body */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Post not found or not publicly visible */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    BlogController_removeComment: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Comment deleted */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Invalid comment ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Comment not found or owned by another user */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    BlogController_updateComment: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateCommentDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CommentResponseDto"];
                };
            };
            /** @description Invalid comment ID or body */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Comment not found or owned by another user */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    BlogController_likePost: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PostLikeResponseDto"];
                };
            };
            /** @description Invalid post ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Post not found or not publicly visible */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    BlogController_unlikePost: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PostLikeResponseDto"];
                };
            };
            /** @description Invalid post ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Post not found or not publicly visible */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    BlogController_addImage: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": {
                    /** Format: binary */
                    file: string;
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PostResponseDto"];
                };
            };
            /** @description Missing image, invalid post ID, invalid image file, or LIMIT_EXCEEDED: post already has 5 images */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Post not found or owned by another user */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Image exceeds 5 MB */
            413: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    BlogController_removeImage: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                imageId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Image removed from post */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Invalid post ID or image ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Post or image not found, or post owned by another user */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    BlogController_listByTag: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
            };
            header?: never;
            path: {
                tag: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedPublishedPostsResponseDto"];
                };
            };
            /** @description Invalid tag or pagination query */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    BlogController_getAuthorPage: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
                itinerariesPage?: components["schemas"]["Object"];
                itinerariesLimit?: components["schemas"]["Object"];
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AuthorPageResponseDto"];
                };
            };
            /** @description Invalid author ID or pagination query */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Author not found, deactivated, or not a user account */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FavouritesController_list: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
                /** @description Optional filter by targetType (hotel or itinerary) */
                type?: "hotel" | "itinerary";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedFavouritesResponseDto"];
                };
            };
            /** @description Invalid filter or pagination query */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Registered user role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FavouritesController_save: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SaveFavouriteDto"];
            };
        };
        responses: {
            /** @description Target was already saved; returns existing favourite */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FavouriteItemResponseDto"];
                };
            };
            /** @description Favourite saved */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FavouriteItemResponseDto"];
                };
            };
            /** @description Invalid targetType or targetId */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Registered user role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Target does not exist or is not publicly visible */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    FavouritesController_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                targetType: "hotel" | "itinerary";
                targetId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Favourite removed */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Invalid targetType or targetId */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Registered user role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Favourite not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminController_listBookings: {
        parameters: {
            query?: {
                /** @description Page number (1-based). Without a type filter, page * limit is capped at 10,000 and deeper rows require a type filter. */
                page?: components["schemas"]["Object"];
                limit?: number;
                /** @description Filter by booking type (flight or hotel) */
                type?: "flight" | "hotel";
                /** @description Filter by booking status */
                status?: "pending_payment" | "confirmed" | "completed" | "expired" | "cancelled";
                /** @description Inclusive start date (YYYY-MM-DD, UTC) filtering booking createdAt */
                from?: string;
                /** @description Inclusive end date (YYYY-MM-DD, UTC) filtering booking createdAt */
                to?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedAdminBookingsResponseDto"];
                };
            };
            /** @description Invalid filter or pagination query */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Admin role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminController_listAuditLogs: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
                action?: "account_suspended" | "account_reactivated" | "moderator_created" | "password_reset" | "provider_deactivated" | "provider_reactivated" | "report_resolved" | "content_hidden" | "content_deleted";
                /** @description `YYYY-MM-DD` (that whole UTC day, inclusive) or an ISO date-time (inclusive) */
                from?: string;
                /** @description `YYYY-MM-DD` (that whole UTC day, inclusive) or an ISO date-time (inclusive) */
                to?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedAuditLogsResponseDto"];
                };
            };
            /** @description Invalid action, date or pagination, or from after to */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Admin role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminController_listReports: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
                /** @description Filter reports by status (defaults to open) */
                status?: "open" | "dismissed" | "content_hidden" | "content_deleted";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedReportsResponseDto"];
                };
            };
            /** @description Invalid filter or pagination query */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Admin role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminController_resolveReport: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ResolveReportDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReportResponseDto"];
                };
            };
            /** @description Invalid report ID or action */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Admin role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Report or target content not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Report has already been resolved */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminController_hideContent: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                type: "post" | "comment" | "review" | "itinerary";
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Content hidden */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Invalid content type or ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Admin role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Content item not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminController_deleteContent: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                type: "post" | "comment" | "review" | "itinerary";
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Content deleted */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Invalid content type or ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Admin role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Content item not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminController_listAccounts: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
                /** @description Case-insensitive literal search matching account name or email */
                q?: string;
                /** @description Filter accounts by role */
                role?: "user" | "admin" | "airline_moderator" | "hotel_moderator";
                /** @description Filter accounts by status */
                status?: "active" | "suspended" | "deactivated";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedAdminAccountsResponseDto"];
                };
            };
            /** @description Invalid filter or pagination query */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Admin role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminController_listProviders: {
        parameters: {
            query?: {
                page?: number;
                limit?: number;
                /** @description Filter providers by type */
                type?: "airline" | "hotel";
                /** @description Filter providers by active status */
                status?: "active" | "inactive";
                /** @description Case-insensitive literal search matching provider name (or code for airlines) */
                q?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedAdminProvidersResponseDto"];
                };
            };
            /** @description Invalid filter or pagination query */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Admin role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminController_createModerator: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateModeratorDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminAccountResponseDto"];
                };
            };
            /** @description Validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Admin role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Referenced airline or hotel not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Email is already registered */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminController_resetUserPassword: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ResetUserPasswordDto"];
            };
        };
        responses: {
            /** @description Password reset and sessions revoked */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Invalid account ID or temporary password */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Admin role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Account not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminController_suspendAccount: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Account suspended */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Invalid account ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Admin role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Account not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Account cannot transition from its current status */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminController_reactivateAccount: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Account reactivated */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Invalid account ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Admin role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Account not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Account cannot transition from its current status */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminController_deactivateProvider: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Provider type (`airline` or `hotel`) */
                type: "airline" | "hotel";
                /** @description Provider ObjectId */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Provider deactivated and notifications/audit events emitted */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Invalid provider type or malformed ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Admin role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Provider not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminController_reactivateProvider: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Provider type (`airline` or `hotel`) */
                type: "airline" | "hotel";
                /** @description Provider ObjectId */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Provider reactivated and notifications/audit events emitted */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Invalid provider type or malformed ID */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Admin role required */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Provider not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
}
