# Business Rules

## Restaurant

- Name: Purple Olive Liverpool
- Address: 289 Speke Rd, Hunt's Cross, Liverpool L25 0NN
- Parking: some free onsite parking, plus a paid car park opposite
- Food: all food is halal
- Takeaway: collection only
- Delivery: not available

## Opening Hours

- Monday: 5:30pm-10:30pm
- Tuesday: 5:30pm-10:30pm
- Wednesday: 5:30pm-10:30pm
- Thursday: 5:30pm-10:30pm
- Friday: 5:30pm-10:30pm
- Saturday: 5:30pm-10:30pm
- Sunday: 4:30pm-10:00pm

## Booking Details

The AI must collect:

- Customer name
- Booking date
- Booking time
- Party size
- Customer phone number

The caller phone number should be captured from Twilio/ElevenLabs call metadata where available, but the AI should still confirm the best contact number for SMS and booking lookup.

## Default Table Duration

- Standard table duration: 90 minutes

## Capacity

- Approximate restaurant capacity: 100 people
- Capacity checks use the standard table duration window.
- Confirmed, pending-approval, and needs-follow-up bookings count towards capacity.
- Cancelled and declined bookings do not count towards capacity.
- Bookings can fill capacity exactly, but requests that would exceed approximate capacity require owner approval.

## Auto-Confirmation Rules

Bookings can be auto-confirmed when all of these are true:

- Booking is during opening hours.
- Party size is 8 or fewer.
- Date is not a special-event date.
- Overlapping active bookings plus the new party size do not exceed approximate capacity.
- Customer provides required details.
- Request is clear and confidence is high.

## Approval Required

Bookings require owner approval when any of these are true:

- Party size is larger than 8.
- Booking is on Christmas Day.
- Booking is on Boxing Day.
- Booking is on New Year's Eve.
- Booking is on New Year's Day.
- Booking is on Valentine's Day.
- Booking is on Mother's Day.
- Booking is on Father's Day.
- Booking is on any Friday in December.
- Overlapping active bookings plus the requested party size would exceed approximate capacity.
- Request is unclear.

## Cancellations and Amendments

Supported for standard bookings when the caller can verify enough details:

- Caller phone number matches booking phone number, or
- Caller provides matching name plus booking date/time.

Large-party and special-event bookings should require approval for amendments.

## Escalation Rules

Escalate or transfer to owner for:

- Large parties.
- Complaints.
- Unclear or unsupported requests.
- Caller asks to speak to a person.
- Caller disputes booking details.
- AI confidence is low.

## FAQ Answers

- Address: Purple Olive Liverpool is at 289 Speke Rd, Hunt's Cross, Liverpool L25 0NN.
- Parking: there is some free onsite parking and a paid car park opposite.
- Halal: all food is halal.
- Takeaway: takeaway is collection only.
- Delivery: delivery is not available.
