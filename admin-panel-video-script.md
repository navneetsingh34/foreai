# FOREAI Admin Panel — Video Walkthrough Script

Target length: about 10–12 minutes. Lines in **bold** are what you say. Lines marked *(Screen)* are what you do while saying it. Speak slowly and pause after each click so the viewer can follow.

Before recording: have the backend and the admin app running, be signed in as an admin, and have one test listing and one test staff email ready so you can delete them on camera.

---

## 1. Intro and sign-in (0:00 – 0:45)

*(Screen: the admin login page)*

**"Hi, this is a walkthrough of the FOREAI admin panel, the internal tool our team uses to manage Idaho foreclosure listings and to manage staff accounts. I'll cover signing in, the listings area — how to add, edit, publish and delete a listing, and what every field means — and then the staff area, where we add team members and control what they can do."**

*(Screen: type email and password, click sign in)*

**"Signing in is by email and password. A staff member signing in for the very first time also gets a one-time code by email, which they enter once to verify their account. After that, they just use their password."**

*(Screen: dashboard)*

**"This is the dashboard. On the left is the sidebar: Dashboard, Listings, Add listing, Enquiries, Sources, Staff and Settings. The Staff link is only visible to admins. The sidebar stays in place while you move around; only the right-hand side loads, and you'll see a small loader there while data comes in."**

---

## 2. The listings page (0:45 – 2:30)

*(Screen: click Listings)*

**"The Listings page shows every foreclosure listing in a table. The columns are Property, County, Type, Sale, Bid or price, Status, Published and Verified."**

*(Screen: point at the filters above the table)*

**"Above the table are filters. You can filter by status — Active, On Hold, Under Offer, Sold or Withdrawn — and by whether a listing is Published or Not published, plus the other filters like county and type. Use these to quickly find what you need."**

*(Screen: open the row's action menu)*

**"Each row has an actions menu. From here you can: Edit the listing; Mark it verified; Publish or Unpublish it; Duplicate it as a new listing, which is handy when two notices are similar; and Change status to any of the other statuses."**

**"Publishing is only available to admins and reviewers. Editors can create and edit listings, but they cannot publish them."**

*(Screen: click a status change, then show the toast)*

**"When a change finishes saving, a small confirmation appears in the bottom-right corner."**

---

## 3. Adding a listing (2:30 – 8:00)

*(Screen: click Add listing)*

**"Now let's add a listing. The form is split into eight sections. You can open and close each one, and each shows a short summary when it's closed. I'll go through them in order."**

### Section 1 — Type and source

**"First, Type and source. Listing type is what kind of listing this is, for example a trustee sale, a sheriff sale, or an online auction. Sale type narrows that down, and the options change depending on the listing type."**

**"Source is where we found the notice, for example a county sheriff's website or a trustee's page. Source URL is the exact page or PDF we copied from. Source reference is the file, case or parcel number we'd use to find it again at the source. And Status at the source is the exact wording the source uses, for example 'Bankruptcy Hold'. Copy it exactly; don't paraphrase."**

### Section 2 — Property match

**"Section two is Property match. This is how we avoid duplicates: the same property can have more than one listing over time, so we attach each listing to a property record."**

**"Choose the County, then enter the Parcel number. This is the main way duplicates are found. Then the Street address, City and ZIP. A note on addresses: notices usually say an address 'may be associated' with the property, and the legal description is the binding one."**

*(Screen: if a match appears, show it)*

**"If the parcel number matches a property we already have, the form offers to attach this listing to it, so you don't create a second copy of the same property."**

### Section 3 — Sale details

**"Section three is Sale details. The fields you see depend on the sale type."**

**"For auctions: Sale date, Sale time in local time and the Time zone, the Auction format — in person, online, or not an auction — and the Sale location, for example the courthouse address. Then the money fields: Opening bid, an Opening bid note for cases where the source says TBD, N/A or credit bid, Buyer's premium, and Reserve price."**

**"One important rule: if the source says N/A or TBD, leave Opening bid empty. Never type zero for an unknown amount."**

**"For priced sales: List price, whether Financing is available, and Payment terms. And there is also a Redemption period field."**

### Section 4 — Loan and legal

**"Section four is Loan and legal. For trustee sales and online auctions you'll see Trustee and loan details: File or TS number, Loan type, the Deed of trust date and instrument number, the date the Notice of default was recorded and its instrument number, the Amount owing, the date that amount is as of, and the Default reason."**

**"If you fill in Amount owing, the 'as of' date is required, and it's usually the notice-of-default date."**

**"For sheriff sales you'll see Court details instead: Case number, Sheriff case number, the Court, and the Judgment amount, which is often not stated in sheriff notices."**

**"You can also add the parties involved, and remove one with the small remove button."**

### Section 5 — Property facts

**"Section five is Property facts: Property type, Occupancy, Beds, Baths in steps of a half, Square feet of living space, Lot size in acres, Year built, Assessed value and the year it was assessed."**

**"Owner of record is admin-only and is never shown on the public site. The Legal description goes here too. Latitude and longitude place the property on the map."**

**"Finally, the Description. This one is shown to users on the public site, so write it clearly."**

### Section 6 — Photos and documents

**"Section six is Photos and documents. Save the draft first, and then you can drag and drop files here or click to choose them: photos of the property and the notice documents. The files are checked before upload, and the server checks the real file type again."**

### Section 7 — Contact

**"Section seven is Contact: the contact name, phone and email for this sale, for example the trustee's office."**

### Section 8 — Admin

**"Section eight is Admin. Status is where the listing stands: Active, On Hold, Under Offer, Sold or Withdrawn. Final sale price is for when it has sold and the price is known. Internal notes are for the team only and are never shown on the public site."**

### The publish checklist and saving

*(Screen: point at the checklist beside or under the form)*

**"As you fill in the form, a live publish checklist shows what is still missing before this listing can be published. Click any item in the checklist and the form jumps to the right section, opens it, and highlights the field."**

*(Screen: click Save)*

**"Click Save to save the draft. If you try to leave with unsaved changes, the page warns you first. After saving you'll see the confirmation toast."**

**"When the checklist is complete, an admin or reviewer can mark the listing as Verified and then Publish it. Verified means someone has checked the details against the source. Publish makes the listing live."**

---

## 4. Editing, duplicating and deleting a listing (8:00 – 9:15)

*(Screen: back on the Listings page, click Edit on a row)*

**"To update a listing, click Edit from the row menu, or click the row itself. The same form opens with everything filled in. Change any field, then click Save. You can also change the status here in the Admin section."**

*(Screen: row menu → Duplicate as new listing)*

**"Duplicate as new listing opens the form pre-filled from an existing listing, so you only change what's different."**

*(Screen: open a test listing, click Delete)*

**"To delete a listing, open it and click Delete. The panel asks 'Delete this listing?' and you have to confirm, so nothing is removed by accident. Deleting is permanent, so if a sale has just finished, it is usually better to set the status to Sold or Withdrawn instead."**

*(Screen: confirm the delete, show the toast)*

---

## 5. Staff (9:15 – 11:30)

*(Screen: click Staff in the sidebar)*

**"Now the Staff page, which only admins can see. It lists everyone on the team with their Name, Email, Role, Status and the date they were Added."**

### Adding staff

*(Screen: click Add staff)*

**"To add someone, click Add staff. Enter their Full name and Email. Then pick a Role: Editor or Reviewer. Editors can create and edit listings. Reviewers can do that and also verify and publish them."**

**"Then choose the Password. 'Generate strong' creates a secure password for them, which is the recommended option. Or choose 'Set manually' and type one yourself, at least eight characters."**

*(Screen: click the create button)*

**"When you create the account, the system emails them their login details. The first time they sign in, they enter the one-time code that's emailed to them, and their status changes from Not verified to Verified."**

### Changing a role

*(Screen: change the role dropdown on a row)*

**"To change someone's role, use the dropdown in their row. It saves straight away, and you'll see the confirmation."**

### Resending an invite

*(Screen: point at an unverified staff member)*

**"If someone hasn't signed in yet, there's a Resend invite link. It emails them fresh login details and replaces their old password, so use it if they lost the original email."**

### Removing staff

*(Screen: click Remove)*

**"To remove someone, click Remove and confirm. They lose access immediately."**

---

## 6. Wrap-up (11:30 – 12:00)

**"To recap: Listings is where you find, filter, publish and change the status of listings. Add listing is an eight-section form with a live checklist that tells you what's missing before you publish. And Staff is where admins add team members, set their roles, resend invites and remove access. Thanks for watching."**

---

## Notes for you while recording

- Enquiries is a placeholder page for now ("coming soon"), so skip it or mention it briefly as a future feature.
- Use a test staff email you can actually open, so you can show the welcome email arriving.
- If a field only appears for a certain sale type, switch the Sale type dropdown on camera to show how the form changes.
