# 🌟 VERITRACE (Verification + Traceability)

[![Deployment](https://img.shields.io/badge/Deployment-Live%20Link-success)]() <!-- [Insert Deployment URL Here] -->
[![Next.js](https://img.shields.io/badge/Next.js-16.2.1-black)](https://nextjs.org/)
[![Azure](https://img.shields.io/badge/Microsoft_Azure-Cloud-blue)](https://azure.microsoft.com/)
[![SQL Server](https://img.shields.io/badge/SQL_Server-Database-red)](https://www.microsoft.com/en-us/sql-server/)

> **VERITRACE** is a comprehensive, cloud-based full-stack platform designed to collect, process, analyze, and visualize social media data. Its primary goal is to **detect misinformation** and analyze how information propagates (diffusion) across social networks.

---

## 🌐 Deployment

**Live Application:** [veritrace-5j68.vercel.app](https://veritrace-5j68.vercel.app)

> [!WARNING]
> **The Azure VM is currently down.** It was shut down after the FYP evaluation to avoid ongoing cloud costs. While it is offline, new tweets are not collected or processed, and the live dashboard may not load data. See the [explainer video](#-explainer-video) and [screenshots](#-screenshots) for the platform in action.

---

## 🎬 Explainer Video

A 1:42 walkthrough: one rumour is followed from its first post to the account behind it, covering how VeriTrace flags it, groups it into narratives, measures its growth, and traces where it spreads.

<p align="center">
  <a href="./screenshots/VeriTrace-Explainer.mp4">
    <img src="./screenshots/VeriTrace-Explainer.jpg" alt="VeriTrace explainer video (click to play)" width="800"/>
  </a>
</p>

<p align="center"><em>Click the image to play. The tweet and accounts in the video are fictional, for privacy.</em></p>

---

## 📸 Screenshots

### Overview Dashboard
<p align="center">
  <img src="./screenshots/Overview.png" alt="Overview Dashboard" width="800"/>
</p>

### Deep Trend Analysis View
<p align="center">
  <img src="./screenshots/Diffusion.png" alt="Trends Diffusion" width="800"/>
</p>

### Interactive Clustered Discussions
<p align="center">
  <img src="./screenshots/Cluster.png" alt="Clusters" width="800"/>
</p>

---

## 🚀 The Core Problem

Social media platforms are catalysts for the rapid spread of misinformation. While existing solutions often focus on single aspects such as detecting misinformation, visualizing trends, or analyzing diffusion in isolation, VERITRACE bridges the gap. 

**There is NO unified system that combines:**
1. Misinformation detection.
2. Information diffusion analysis.
3. Interactive visualization.

**VERITRACE solves this.** By providing a scalable, intelligent platform, it detects misinformation, dynamically tracks how it spreads, and visualizes those insights clearly.

---

## 🏗️ System Architecture

VERITRACE is built on a highly scalable cloud architecture, integrating machine learning into a real-time data pipeline.

### 1. Data Collection Layer
- Fetches real-time tweet data via a **Twitter API (API Hub)**.
- Collects raw tweet text, user profiles, timestamps, and deep engagement metrics.

### 2. Data Storage Layer
- Raw and processed data are securely stored in **Microsoft SQL Server**.
- The database is fully hosted and managed on **Microsoft Azure Cloud**.

### 3. Processing Layer (Azure VM)
A dedicated Azure Virtual Machine runs powerful extraction scripts:
- **Sentiment Analysis:** Utilizes the pre-trained Cardiff NLP Twitter model.
- **Misinformation Classification:** A fine-tuned multilingual BERT combined with a random forest (see [Machine Learning Engine](#-machine-learning-engine)).
- **Clustering:** Groups tweets efficiently to discover emerging trends and topics.

### 4. Diffusion Modeling
- Tracks propagation patterns over continuous time periods.
- Analyzes network spread topology: who is sharing the information and how fast it travels.

### 5. Frontend & Visualization
- **Next.js 16 + React 19**: Drives the high-performance, dynamic user interface.
- **Recharts, Leaflet & GSAP**: Charts, geographic propagation maps and animation.
- **Power BI Integration**: Renders deep, interactive dashboards and visual analytics.
- **MongoDB**: Stores user accounts and profiles for authentication.

---

## ✨ Core Features

### 📊 Comprehensive Dashboard
- **Total Tweets Count** and data intake monitoring.
- **Misinformation Ratio:** Clear representation of real information versus misinformation.
- **Sentiment Distribution:** Aggregated overall sentiment (Positive, Negative, Neutral).
- **Trending Topics & Clustered Discussions.**

### 📈 Deep Trend Analysis
- **Micro-level View:** Dive deep into fully isolated trends based on specific topics.
- **Sentiment Breakdown:** Detailed per-topic sentiment tracking.
- **Diffusion Timeline:** Step-by-step visualization of how a topic spread across the user network.
- **Misinformation Confidence Classification.**

### 🔍 Search & Filtering Engine
- Quickly search existing data by specific keywords.
- Dynamic filtering capabilities by:
  - Date & time range
  - Sentiment bounds (Positive, Negative, Neutral)
  - Specific trend / topic

---

## 👥 User Roles & Access

VERITRACE features a tailored Role-Based Access Control (RBAC) system:

| Role | Capabilities |
|------|--------------|
| **General User** | View dashboards, explore trends, utilize search filters. (Read-only access) |
| **Admin** | Full system control. Manage users/roles, adjust API scraping parameters limits, and monitor infrastructure usage. |

---

## 🧠 Machine Learning Engine

VERITRACE relies on a robust combination of NLP, clustering, and behavioral modeling:

1. **Sentiment Analysis:** Handled by the highly accurate **Cardiff NLP Twitter** model.
2. **Misinformation Classification:** A two-stage engine.
   - **Cleaning & tokenizing:** links, @mentions and `#` signs are stripped, then each tweet is split into up to 128 tokens.
   - **Multilingual BERT** (`bert-base-multilingual-cased`, fine-tuned on **WELFake + PHEME**) reads the wording for cues typical of misinformation, such as hype and urgency. Its score is calibrated with logistic regression.
   - **Random forest** combines that text score with features of the posting account (followers, following, verified) and of how the tweet spreads (retweets, engagement, thread size and depth, burst ratio).
   - Output: a label, a probability and a confidence level (High ≥ 0.75, Medium ≥ 0.55, otherwise Low).
3. **Clustering:** Unsupervised learning to proactively group overlapping tweets into singular, contextually connected "trends".
4. **Diffusion Analysis:** Advanced network analysis to track propagation flow across nodes (users).

---

## 💡 Key Innovations

- **Unified Pipeline:** Seamless integration of detection + diffusion + advanced visualization in **ONE** platform.
- **Real-Time Cloud Analytics:** Entirely hosted on a resilient cloud infrastructure capable of processing streaming patterns.
- **Adaptive Learning:** The ML classification engine adapts and learns continuously from designated Analyst overrides.
- **Targeted Insights:** Allows tracking down not only "if" an event is fake, but "how" it was spread.

---

## ⚠️ Limitations & Considerations

While highly scalable, VERITRACE is bound by the following considerations:
- **API Dependencies:** Data ingestion ceilings and real-time freshness are restricted by Twitter/X API rate limits.
- **Model Bias/Accuracy:** Initial classification accuracy heavily hinges on foundational model training data.
- **Compute Scalability:** Real-time processing speed and diffusion tracking in the Pipeline Layer are tied natively to the allocated Azure VM capacity resources.

---

## 🛠️ Getting Started (Local Development)

To run the Next.js frontend locally:

1. Clone the repository and navigate into the project directory.
2. Install necessary node modules:
   ```bash
   npm install
   ```
3. Create a local `.env.local` or `.env` file (refer to the environment setup standards for Database strings, Auth secrets, etc.).
4. Run the development server:
   ```bash
   npm run dev
   ```
5. Open [http://localhost:3000](http://localhost:3000) in your browser to view the application.

*Data collection and processing layers require the Azure SQL Server database and the Azure VM Python backend to be provisioned and highly available.*

---

## 👨‍💻 Team

Final Year Project, **NUST**

- Abdul Hannan Amir
- Muhammad Areeb
- Muhammad Asim Umar
- Muhammad Mahi Mahesser
