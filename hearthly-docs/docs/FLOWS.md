# Hearthly Flows

Redrawn from the four diagrams on the Flows page of the design mockup. Diamonds are decisions; red/failure paths are where the platform or ops desk steps in. The booking state machine (section 5) is a proposal derived from the booking flow and the screen states; see [PRD](PRD.md) section 8.

## 1. Customer sign-up and login

One flow for new and returning customers. Mobile number plus OTP is the only way to sign in; there is no password.

```mermaid
flowchart LR
  A([Open the app]) --> B{Signed in on this phone?}
  B -- yes --> H([Home screen])
  B -- no --> C[Welcome<br/>English or हिंदी]
  C --> D[Mobile number<br/>+91, WhatsApp opt-in]
  D --> E[6-digit OTP<br/>auto-filled from SMS]
  E -- wrong code --> W[Wrong code<br/>resend after 30 s;<br/>5 wrong tries locks for 15 min]
  W -- retry --> E
  E --> F{New number?}
  F -- yes --> N[Your name<br/>email optional]
  N --> AD[Home address<br/>society, tower, flat,<br/>how the gate approves]
  AD --> H
  F -- no --> H
  style W fill:#FBE5EC,stroke:#B1305A
  style H fill:#E2F2EA,stroke:#2C7A57
```

## 2. Partner sign-up and verification

A worker can sign up alone on the phone, or with an ops agent at a field camp (the first five steps). No home job until police verification passes.

```mermaid
flowchart LR
  subgraph camp[Ops agent can do these at a field camp]
    L[Language<br/>हिंदी or English] --> P[Mobile and OTP<br/>optional referral by a fellow worker]
    P --> T[Trade<br/>experience and work area]
    T --> I[Identity<br/>Aadhaar via DigiLocker,<br/>selfie, police consent]
    I --> U[UPI ID<br/>bank name must match Aadhaar]
  end
  U --> R[Under review<br/>police check sent,<br/>skill test booked]
  R --> Q{Police check passed?}
  Q -- no --> X[Not approved<br/>reason sent by SMS]
  Q -- yes --> S{Skill test passed?}
  S -- yes --> TT[Trade tier<br/>trade jobs and day rate]
  S -- no --> HT[Helper tier only<br/>retest at next camp]
  TT --> G([Go online<br/>accident cover on, job offers start])
  HT --> G
  style X fill:#FBE5EC,stroke:#B1305A
  style G fill:#E2F2EA,stroke:#2C7A57
```

## 3. Booking, from request to rating

```mermaid
flowchart LR
  A[Pick a category<br/>fixed task, by time or quote] --> B[Details<br/>time, photos, voice note, material]
  B --> C[Confirm with UPI<br/>pay after the job,<br/>or AutoPay for recurring]
  C --> D[Offer to workers<br/>verified, within 3-5 km]
  D --> E{Accepted in time?}
  E -- no --> OPS[Ops desk<br/>assigns a worker by hand]
  OPS --> F
  E -- yes --> F[Worker assigned<br/>gate pass shared on WhatsApp]
  F --> G{Worker on track?}
  G -- no --> SUB[Substitute<br/>slot offered nearby, customer told]
  SUB --> F
  G -- yes --> H[Arrives<br/>gate OTP, geofence clock-in]
  H --> I[Work done<br/>material bills approved]
  I --> J[Customer confirms<br/>or reports a problem]
  J -- problem --> DD[Dispute desk<br/>rework or refund]
  J --> K[UPI payment<br/>labor + material at cost]
  K --> M[Same-day payout<br/>to the worker's UPI]
  M --> N([Both rate each other])
  style OPS fill:#FBE5EC,stroke:#B1305A
  style SUB fill:#FBE5EC,stroke:#B1305A
  style DD fill:#FBE5EC,stroke:#B1305A
  style N fill:#E2F2EA,stroke:#2C7A57
```

Note: on the canvas the "Dispute desk" branch leaves from "Customer confirms or reports a problem"; the diagram does not show where a resolved dispute rejoins. Assumption: a resolved dispute continues to payment or ends in a refund.

## 4. Admin sign-in

Staff accounts are created by an admin; there is no self sign-up. Every sign-in goes to the audit log.

```mermaid
flowchart LR
  A([Open the admin site]) --> B[Work email and password]
  B -- wrong password --> L[5 tries locks for 15 min]
  L -- retry --> B
  B --> C[6-digit code<br/>from an authenticator app]
  C -- wrong --> C
  C -- lost phone --> R[Another admin resets two-step]
  R --> C
  C --> D([Dashboard for your role:<br/>ops, verification or finance])
  B -.-> AU[(Audit log)]
  C -.-> AU
  style L fill:#FBE5EC,stroke:#B1305A
```

## 5. Booking and job state machine (proposal)

```mermaid
stateDiagram-v2
  [*] --> requested: Confirm booking
  requested --> finding_worker: matching starts
  requested --> quote_pending: quote job, site visit requested
  requested --> canceled: customer cancels (free)
  quote_pending --> quote_received: painter quotes
  quote_pending --> canceled
  quote_received --> finding_worker: customer accepts
  quote_received --> canceled: customer declines
  finding_worker --> assigned: worker accepts
  finding_worker --> unfilled: no accept, escalated to dispatch
  finding_worker --> canceled: customer or ops cancels (free)
  unfilled --> assigned: ops assigns
  unfilled --> finding_worker: customer retry or ops widens radius
  unfilled --> canceled
  assigned --> on_the_way: worker starts travel
  assigned --> substitute_pending: call-off or ops action
  assigned --> canceled: fee [FEE] applies
  substitute_pending --> assigned: substitute accepts
  substitute_pending --> unfilled: none found
  substitute_pending --> canceled: customer cancels (free)
  on_the_way --> arrived: inside geofence
  on_the_way --> substitute_pending: worker late or drops
  arrived --> in_progress: correct start code
  in_progress --> awaiting_payment: worker marks done
  awaiting_payment --> paid: UPI success
  awaiting_payment --> disputed: customer reports problem
  paid --> completed: payout sent, ratings exchanged
  paid --> disputed
  completed --> disputed: inside rework window
  disputed --> completed: rework done
  disputed --> refunded: refund approved
  refunded --> [*]
  completed --> [*]
  canceled --> [*]
```

Sub-state machines:

```mermaid
stateDiagram-v2
  direction LR
  state "Material bill" as MB {
    [*] --> none
    none --> submitted: worker uploads bill photo
    submitted --> approved: customer approves
    submitted --> question_asked: customer asks a question
    question_asked --> submitted: worker replies
    submitted --> disputed: ops review
    disputed --> approved
  }
```

```mermaid
stateDiagram-v2
  direction LR
  state "Payout" as PO {
    [*] --> pending: payment succeeded
    pending --> sent: UPI transfer ok
    pending --> failed: UPI transfer failed
    failed --> pending: retry
  }
```
