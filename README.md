# 🏏 AI Agent IPL Auction Simulator

A **multi-agent auction simulation engine** that models an IPL-style player auction using **TypeScript, Node.js, and local AI agents**.

This project demonstrates how **small local LLMs (like Ministral-3B)** can be orchestrated within a **deterministic system** to simulate strategic decision-making under constraints.

---

## 🚀 Overview

- Simulates an IPL-style auction:
  - 5 teams (AI agents)
  - 180 players
  - Squad size: 15 players per team
  - Budget-constrained bidding system

- Each team is powered by a lightweight AI agent with a defined strategy
- Auction decisions are made in real-time via structured prompts

---

## 🧠 Architecture

This project follows a **hybrid design**:

### 1. Deterministic Engine (Core System)

Handles:

- Auction flow
- Budget tracking
- Squad constraints
- Bid resolution

### 2. AI Agent Layer

Each team is represented by an agent that:

- Evaluates players
- Decides whether to bid or pass
- Operates under strict constraints

> ⚠️ AI is used for _decision assistance_, not system control.

---

## ⚙️ Tech Stack

- **Node.js + TypeScript**
- **Ollama** (local LLM runtime)
- **ai SDK**
- **Zod** (structured output validation)

---
