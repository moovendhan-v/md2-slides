<!-- layout: custom:address-bar-page -->
^ api.example.com/v1/bookings
# Everything you can do with a booking
:::cards
- download-simple | GET /bookings | A page of 50, newest first
- plus | POST /bookings | Make one. Send an Idempotency-Key
- pencil-simple | PATCH /bookings/{id} | Change the date or the guests
- trash | DELETE /bookings/{id} | Free until the day before
:::
