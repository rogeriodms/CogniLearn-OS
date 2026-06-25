# Pack AWS — Certificação SAA-C03

> **packId:** `aws-saa`  
> **Versão alvo:** 0.9.0  
> **Conceitos:** ~85  
> **Nível:** Associate (Solutions Architect)  
> **Exame:** AWS Certified Solutions Architect – Associate (SAA-C03)  
> **Produto:** App certificação AWS (pós-MVP)

---

## 1. Objetivo e Escopo

Especificar o **Knowledge Pack AWS SAA-C03** para preparação offline da certificação **AWS Certified Solutions Architect – Associate**. O pack cobre os quatro domínios oficiais do exam guide, com foco em cenários de design, serviços core e best practices — alinhado ao perfil `exam_focused` do RAG.

### Entregáveis

- Schema `manifest.json` para `aws-saa`
- Grafo curricular ~85 conceitos mapeados ao exam guide
- Chunks de cenário (exam-style)
- Tabelas de progressão Foundational → Associate → Deep Dive

### Fora do escopo

- Labs hands-on com conta AWS real (integração futura)
- Certificações Professional/Specialty
- Simulado completo cronometrado (M08 Examiner + pack separado)

---

## 2. Contexto e Alinhamento SAA-C03

### Domínios oficiais do exame (pesos)

| Domínio AWS | Peso exame | Domínio pack | Conceitos |
|-------------|------------|--------------|-----------|
| Design Secure Architectures | 30% | security-identity | 22 |
| Design Resilient Architectures | 26% | resilience-fault-tolerance | 20 |
| Design High-Performing Architectures | 24% | performance-scaling | 18 |
| Design Cost-Optimized Architectures | 20% | cost-optimization | 15 |
| Cross-cutting / Fundamentals | — | aws-fundamentals | 10 |
| **Total** | **100%** | | **~85** |

---

## 3. manifest.json — aws-saa 0.9.0

```json
{
  "schemaVersion": 1,
  "packId": "aws-saa",
  "version": "0.9.0",
  "title": "AWS Solutions Architect Associate (SAA-C03)",
  "description": "Preparação offline para certificação AWS SAA-C03 — design de arquitecturas seguras, resilientes, performantes e cost-effective",
  "language": "en",
  "targetAudience": "pt-BR",
  "embeddingModel": "bge-small-en-v1.5",
  "embeddingDimensions": 384,
  "contentHash": "sha256:aws09content...",
  "embeddingsHash": "sha256:aws09embed...",
  "curriculumHash": "sha256:aws09curr...",
  "conceptCount": 85,
  "documentCount": 38,
  "chunkCount": 420,
  "estimatedHours": 60,
  "minAppVersion": "1.2.0",
  "createdAt": "2025-09-01T00:00:00Z",
  "updatedAt": "2025-11-15T00:00:00Z",
  "author": "CogniLearn Content Team",
  "license": "CC-BY-SA-4.0",
  "tags": ["aws", "saa-c03", "certification", "cloud", "architecture"],
  "rankingProfile": "exam_focused",
  "chunkingDefaults": {
    "strategy": "semantic",
    "maxChunkTokens": 512,
    "overlapTokens": 80
  },
  "metadata": {
    "examCode": "SAA-C03",
    "examVersion": "2024",
    "examDomains": [
      "secure-architectures",
      "resilient-architectures",
      "high-performing-architectures",
      "cost-optimized-architectures"
    ],
    "primarySkill": "certification",
    "hasDiagramAssets": true
  }
}
```

---

## 4. Estrutura de Directórios

```
aws-saa-pack-0.9.0/
├── manifest.json
├── content/
│   ├── curriculum.json
│   ├── documents/
│   │   ├── fundamentals/
│   │   │   ├── doc-aws-global-infrastructure.md
│   │   │   ├── doc-shared-responsibility.md
│   │   │   └── doc-well-architected-framework.md
│   │   ├── security/
│   │   │   ├── doc-iam-fundamentals.md
│   │   │   ├── doc-kms-encryption.md
│   │   │   ├── doc-vpc-security-groups-nacls.md
│   │   │   └── doc-waf-shield-guardduty.md
│   │   ├── compute/
│   │   │   ├── doc-ec2-families.md
│   │   │   ├── doc-lambda-serverless.md
│   │   │   └── doc-ecs-eks-containers.md
│   │   ├── storage/
│   │   │   ├── doc-s3-fundamentals.md
│   │   │   ├── doc-ebs-efs-storage.md
│   │   │   └── doc-s3-glacier-lifecycle.md
│   │   ├── networking/
│   │   │   ├── doc-vpc-subnets-routing.md
│   │   │   ├── doc-alb-nlb-gateway-lb.md
│   │   │   └── doc-route53-dns.md
│   │   ├── databases/
│   │   │   ├── doc-rds-aurora.md
│   │   │   ├── doc-dynamodb-key-design.md
│   │   │   └── doc-elasticache-redis.md
│   │   ├── resilience/
│   │   │   ├── doc-multi-az-multi-region.md
│   │   │   ├── doc-backup-disaster-recovery.md
│   │   │   └── doc-auto-scaling-patterns.md
│   │   ├── integration/
│   │   │   ├── doc-sqs-sns-eventbridge.md
│   │   │   └── doc-api-gateway-patterns.md
│   │   └── scenarios/
│   │       ├── doc-scenario-ecommerce.md
│   │       ├── doc-scenario-data-lake.md
│   │       └── doc-scenario-hybrid-cloud.md
│   └── goals/
│       ├── saa-security-domain-goal.json
│       └── saa-full-exam-prep-goal.json
├── embeddings/
│   ├── index.json
│   └── vectors/
└── assets/
    └── images/
        ├── vpc-architecture-diagram.png
        ├── s3-tiering-diagram.png
        └── multi-az-failover.png
```

---

## 5. Grafo Curricular — Visão Global

```mermaid
graph TD
    subgraph Fundamentals["aws-fundamentals"]
        GI[aws-global-infrastructure]
        SR[shared-responsibility-model]
        WAF[well-architected-framework]
        REG[aws-regions-azs]
    end

    subgraph Security["security-identity — 30% exame"]
        IAM[iam-users-roles-policies]
        IAMO[iam-organizations-scp]
        KMS[kms-encryption-at-rest]
        VPCSEC[vpc-security-groups-nacls]
        WAFSEC[waf-shield-guardduty]
        SECNET[private-link-vpc-endpoints]
    end

    subgraph Storage["storage — cross-domain"]
        S3[s3-bucket-fundamentals]
        S3LC[s3-lifecycle-glacier]
        EBS[ebs-volume-types]
        EFS[efs-shared-storage]
    end

    subgraph Compute["compute"]
        EC2[ec2-instance-types]
        ASG[auto-scaling-groups]
        LAMBDA[lambda-serverless]
        ECS[ecs-fargate-patterns]
    end

    subgraph Network["networking"]
        VPC[vpc-subnets-cidr]
        RT[route-tables-igw-nat]
        ALB[alb-nlb-selection]
        R53[route53-routing-policies]
    end

    subgraph Database["databases"]
        RDS[rds-multi-az-read-replicas]
        AURORA[aurora-serverless-v2]
        DDB[dynamodb-partition-keys]
        CACHE[elasticache-use-cases]
    end

    subgraph Resilience["resilience — 26% exame"]
        MAZ[multi-az-architecture]
        MREG[multi-region-dr-strategies]
        BACKUP[aws-backup-recovery]
        RTO[rto-rpo-design]
    end

    subgraph Performance["performance — 24% exame"]
        CDN[cloudfront-caching]
        PERFDB[database-performance-tuning]
        ELASTIC[elastic-scaling-patterns]
    end

    subgraph Cost["cost — 20% exame"]
        RI[reserved-savings-plans]
        SPOT[spot-instances-strategy]
        COST[cost-explorer-budgets]
        S3COST[s3-storage-classes-cost]
    end

    GI --> SR
    SR --> WAF
    GI --> REG
    WAF --> IAM
    IAM --> IAMO
    IAM --> KMS
    REG --> VPC
    VPC --> VPCSEC
    VPC --> RT
    VPCSEC --> WAFSEC
    VPC --> ALB
    ALB --> R53
    VPC --> EC2
    EC2 --> ASG
    ASG --> MAZ
    S3 --> S3LC
    S3 --> S3COST
    RDS --> AURORA
    RDS --> MAZ
    DDB --> CACHE
    MAZ --> MREG
    MREG --> BACKUP
    BACKUP --> RTO
    CDN --> PERFDB
    EC2 --> RI
    EC2 --> SPOT
    RI --> COST
    LAMBDA --> ECS
    SECNET --> VPCSEC
```

---

## 6. Catálogo de Conceitos (~85)

### 6.1 aws-fundamentals (10)

| id | title | level | difficultyBase | examWeight | documentRefs |
|----|-------|-------|----------------|------------|--------------|
| aws-global-infrastructure | AWS Global Infrastructure | Foundational | 0.25 | cross | doc-aws-global-infrastructure |
| aws-regions-azs | Regions and Availability Zones | Foundational | 0.28 | cross | doc-aws-global-infrastructure |
| shared-responsibility-model | Shared Responsibility Model | Foundational | 0.30 | 30% sec | doc-shared-responsibility |
| well-architected-framework | Well-Architected Framework | Foundational | 0.32 | cross | doc-well-architected-framework |
| aws-account-structure | AWS Account Best Practices | Foundational | 0.30 | cross | doc-aws-global-infrastructure |
| aws-support-plans | AWS Support Plans Overview | Foundational | 0.25 | cross | doc-aws-global-infrastructure |
| aws-pricing-model | AWS Pricing Fundamentals | Foundational | 0.28 | 20% cost | doc-aws-global-infrastructure |
| aws-console-cli | Console vs CLI vs SDK | Foundational | 0.22 | cross | doc-aws-global-infrastructure |
| aws-service-categories | Service Categories Map | Foundational | 0.30 | cross | doc-aws-global-infrastructure |
| aws-compliance-overview | Compliance Programs Overview | Foundational | 0.35 | 30% sec | doc-shared-responsibility |

### 6.2 security-identity (22)

| id | title | level | difficultyBase | examDomain |
|----|-------|-------|----------------|------------|
| iam-users-roles-policies | IAM Users, Roles, Policies | Associate | 0.40 | secure |
| iam-policy-evaluation | IAM Policy Evaluation Logic | Associate | 0.50 | secure |
| iam-organizations-scp | Organizations and SCPs | Associate | 0.48 | secure |
| iam-identity-center | IAM Identity Center (SSO) | Associate | 0.45 | secure |
| iam-assume-role | AssumeRole and Cross-Account | Associate | 0.52 | secure |
| kms-encryption-at-rest | KMS and Encryption at Rest | Associate | 0.48 | secure |
| kms-key-rotation | KMS Key Management and Rotation | Deep | 0.55 | secure |
| s3-bucket-policies | S3 Bucket Policies vs ACLs | Associate | 0.45 | secure |
| s3-encryption-options | S3 Encryption Options | Associate | 0.42 | secure |
| vpc-security-groups-nacls | Security Groups vs NACLs | Associate | 0.45 | secure |
| vpc-flow-logs | VPC Flow Logs | Associate | 0.40 | secure |
| waf-shield-guardduty | WAF, Shield, GuardDuty | Associate | 0.50 | secure |
| secrets-manager | Secrets Manager vs Parameter Store | Associate | 0.48 | secure |
| private-link-vpc-endpoints | PrivateLink and VPC Endpoints | Associate | 0.52 | secure |
| cloudtrail-logging | CloudTrail and Audit Logging | Associate | 0.45 | secure |
| config-compliance | AWS Config and Compliance | Associate | 0.48 | secure |
| macie-data-discovery | Macie for Data Discovery | Deep | 0.55 | secure |
| inspector-vulnerability | Inspector Vulnerability Scanning | Deep | 0.50 | secure |
| cognito-auth | Cognito User Pools vs Identity | Associate | 0.45 | secure |
| mfa-best-practices | MFA and Credential Best Practices | Associate | 0.38 | secure |
| least-privilege-design | Least Privilege Architecture | Associate | 0.50 | secure |
| security-scenario-review | Security Scenario Review | Deep | 0.65 | secure |

### 6.3 storage + compute + networking (28 — resumo)

| id | title | domain | difficultyBase |
|----|-------|--------|----------------|
| s3-bucket-fundamentals | S3 Bucket Fundamentals | storage | 0.35 |
| s3-lifecycle-glacier | S3 Lifecycle and Glacier | storage | 0.42 |
| s3-storage-classes-cost | S3 Storage Classes and Cost | cost | 0.45 |
| s3-cross-region-replication | S3 Cross-Region Replication | resilience | 0.48 |
| ebs-volume-types | EBS Volume Types (gp3, io2) | storage | 0.40 |
| efs-shared-storage | EFS Shared File Storage | storage | 0.42 |
| ec2-instance-types | EC2 Instance Families | compute | 0.38 |
| ec2-placement-groups | EC2 Placement Groups | performance | 0.45 |
| auto-scaling-groups | Auto Scaling Groups | resilience | 0.45 |
| lambda-serverless | Lambda and Serverless Patterns | compute | 0.48 |
| ecs-fargate-patterns | ECS and Fargate | compute | 0.50 |
| vpc-subnets-cidr | VPC, Subnets, CIDR | networking | 0.40 |
| route-tables-igw-nat | Route Tables, IGW, NAT Gateway | networking | 0.48 |
| alb-nlb-selection | ALB vs NLB vs Gateway LB | networking | 0.52 |
| route53-routing-policies | Route 53 Routing Policies | networking | 0.50 |
| cloudfront-caching | CloudFront and Edge Caching | performance | 0.45 |
| direct-connect-vpn | Direct Connect vs Site-to-Site VPN | networking | 0.55 |
| rds-multi-az-read-replicas | RDS Multi-AZ and Read Replicas | database | 0.48 |
| aurora-serverless-v2 | Aurora and Serverless v2 | database | 0.52 |
| dynamodb-partition-keys | DynamoDB Partition Key Design | database | 0.55 |
| elasticache-use-cases | ElastiCache Redis/Memcached | database | 0.45 |
| sqs-sns-eventbridge | SQS, SNS, EventBridge | integration | 0.48 |
| api-gateway-patterns | API Gateway Patterns | integration | 0.50 |
| step-functions-orchestration | Step Functions | integration | 0.52 |
| kinesis-streams | Kinesis Data Streams | performance | 0.55 |
| athena-glue-data-catalog | Athena and Glue Data Catalog | storage | 0.50 |
| ebs-snapshot-amis | EBS Snapshots and AMIs | resilience | 0.42 |
| instance-store-vs-ebs | Instance Store vs EBS | storage | 0.40 |

### 6.4 resilience + performance + cost (25)

| id | title | examDomain | difficultyBase |
|----|-------|------------|----------------|
| multi-az-architecture | Multi-AZ Architecture Patterns | resilient | 0.45 |
| multi-region-dr-strategies | Multi-Region DR Strategies | resilient | 0.55 |
| aws-backup-recovery | AWS Backup and Recovery | resilient | 0.48 |
| rto-rpo-design | RTO/RPO Design Decisions | resilient | 0.58 |
| pilot-light-warm-standby | Pilot Light vs Warm Standby | resilient | 0.60 |
| elastic-scaling-patterns | Elastic Scaling Patterns | performance | 0.48 |
| database-performance-tuning | Database Performance Tuning | performance | 0.55 |
| caching-strategies | Caching Strategies (CDN, Redis) | performance | 0.50 |
| reserved-savings-plans | Reserved Instances and Savings Plans | cost | 0.45 |
| spot-instances-strategy | Spot Instances Strategy | cost | 0.48 |
| cost-explorer-budgets | Cost Explorer and Budgets | cost | 0.42 |
| rightsizing-recommendations | Rightsizing Recommendations | cost | 0.45 |
| s3-intelligent-tiering | S3 Intelligent-Tiering | cost | 0.40 |
| lambda-cost-optimization | Lambda Cost Optimization | cost | 0.48 |
| scenario-ecommerce | Scenario: E-commerce Architecture | cross | 0.62 |
| scenario-data-lake | Scenario: Data Lake on S3 | cross | 0.65 |
| scenario-hybrid-cloud | Scenario: Hybrid Cloud | cross | 0.60 |
| scenario-migration | Scenario: Migration Strategies (6Rs) | cross | 0.58 |
| scenario-serverless-api | Scenario: Serverless REST API | cross | 0.55 |
| scenario-high-traffic | Scenario: High Traffic Event | cross | 0.65 |
| exam-question-strategies | Exam Question Strategies | meta | 0.35 |
| exam-elimination-techniques | Answer Elimination Techniques | meta | 0.40 |
| exam-time-management | Time Management (65 questions) | meta | 0.30 |
| exam-service-selection | When to Choose Which Service | cross | 0.55 |
| exam-review-checklist | Pre-Exam Review Checklist | meta | 0.45 |

---

## 7. Progressão de Dificuldade

### 7.1 Fases de estudo

| Fase | Nome | Conceitos | difficultyBase | Horas | Objectivo |
|------|------|-----------|----------------|-------|-----------|
| 1 | Foundational | 10 | 0.22–0.35 | 8h | Infra global, shared responsibility, WAF |
| 2 | Core Services | 35 | 0.35–0.50 | 22h | IAM, VPC, EC2, S3, RDS |
| 3 | Associate Depth | 25 | 0.45–0.58 | 18h | DR, encryption, scaling, integration |
| 4 | Exam Scenarios | 15 | 0.55–0.65 | 12h | Cenários integrados estilo exame |

### 7.2 Progressão por domínio de exame

| Domínio exame | Ordem estudo | Semanas | Pré-requisitos |
|---------------|--------------|---------|----------------|
| Fundamentals | 1 | 1 | — |
| Secure (30%) | 2 | 2–3 | fundamentals ≥ 70% |
| Resilient (26%) | 3 | 2 | VPC + EC2 + RDS |
| High-Performing (24%) | 4 | 2 | compute + storage |
| Cost-Optimized (20%) | 5 | 1–2 | todos core services |
| Scenarios | 6 | 2 | todos domínios ≥ 60% |

### 7.3 Tabela difficultyBase × tipo chunk

| contentType | difficultyBase offset | Exemplo |
|-------------|----------------------|---------|
| explanation | +0.00 | IAM policy structure |
| reference | -0.05 | Tabela comparação SG vs NACL |
| example | +0.05 | Código bucket policy JSON |
| exercise | +0.15 | Questão estilo exame 4 opções |
| summary | -0.10 | Cheat sheet VPC |

### 7.4 Ramp adaptativa certificação

```mermaid
flowchart TD
    A[Conceito novo] --> B[Chunks explanation + reference]
    B --> C[Exercise chunks com hints]
    C --> D{mastery ≥ 70?}
    D -->|Não| E[Revisão spaced + contrasts]
    D -->|Sim| F[Scenario chunks sem hints]
    F --> G{mastery ≥ 85?}
    G -->|Sim| H[Marcar domínio exam-ready]
```

---

## 8. Chunks de Exemplo

### 8.1 Chunk explicativo — IAM

**chunkId:** `doc-iam-fundamentals#0002`

```json
{
  "chunkId": "doc-iam-fundamentals#0002",
  "documentId": "doc-iam-fundamentals",
  "sequence": 2,
  "text": "## IAM Policy Evaluation Logic\n\nWhen multiple policies apply, AWS evaluates in this order:\n\n1. **Explicit Deny** — always wins\n2. **Explicit Allow** — if no deny\n3. **Implicit Deny** — default\n\n**Exam tip:** If two policies seem to conflict, look for an explicit DENY first.\n\nExample policy snippet:\n```json\n{\n  \"Effect\": \"Allow\",\n  \"Action\": \"s3:GetObject\",\n  \"Resource\": \"arn:aws:s3:::my-bucket/*\"\n}\n```\n\n**SCP vs Identity Policy:** SCPs set maximum permissions for accounts in an Organization — they cannot grant permissions, only restrict.",
  "metadata": {
    "conceptIds": ["iam-policy-evaluation", "iam-organizations-scp"],
    "domain": "security-identity",
    "level": "Associate",
    "difficulty": 0.50,
    "contentType": "explanation",
    "examDomain": "secure-architectures",
    "examTip": true
  },
  "tokenEstimate": 285
}
```

### 8.2 Chunk exercício — cenário exame

**chunkId:** `doc-scenario-ecommerce#0004`

```json
{
  "chunkId": "doc-scenario-ecommerce#0004",
  "documentId": "doc-scenario-ecommerce",
  "sequence": 4,
  "text": "## Practice Question: E-commerce Peak Traffic\n\nA company runs an e-commerce site on EC2 with RDS MySQL. During sales events, traffic spikes 10x for 4 hours.\n\n**Requirements:**\n- Handle variable load cost-effectively\n- Minimize database load\n- Maintain session affinity for shopping cart\n\nWhich architecture BEST meets these requirements?\n\nA) Single larger EC2 instance + RDS Multi-AZ\nB) ALB + Auto Scaling Group + ElastiCache Redis + RDS Read Replica\nC) CloudFront only in front of single EC2\nD) Lambda replacing all EC2 with DynamoDB\n\n<details>\n<summary>Answer</summary>\n**B** — ASG handles scale-out; ElastiCache offloads session/read load; Read Replica reduces primary DB pressure. A doesn't scale; C lacks compute scaling; D is over-engineered migration.\n</details>",
  "metadata": {
    "conceptIds": ["scenario-high-traffic", "auto-scaling-groups", "elasticache-use-cases"],
    "domain": "scenarios",
    "level": "Deep",
    "difficulty": 0.62,
    "contentType": "exercise",
    "examDomain": "high-performing-architectures"
  },
  "tokenEstimate": 320
}
```

### 8.3 Chunk referência — S3 storage classes

**chunkId:** `doc-s3-glacier-lifecycle#0001`

```json
{
  "chunkId": "doc-s3-glacier-lifecycle#0001",
  "documentId": "doc-s3-glacier-lifecycle",
  "sequence": 1,
  "text": "## S3 Storage Classes Comparison\n\n| Class | Use Case | Retrieval | Min Duration |\n|-------|----------|-----------|-------------|\n| S3 Standard | Frequent access | milliseconds | — |\n| S3 IA | Infrequent, rapid access | milliseconds | 30 days |\n| S3 One Zone-IA | Non-critical, infrequent | milliseconds | 30 days |\n| Glacier Instant | Archive, instant retrieval | milliseconds | 90 days |\n| Glacier Flexible | Archive | minutes–hours | 90 days |\n| Glacier Deep Archive | Long-term archive | 12 hours | 180 days |\n\n**Cost exam pattern:** Match access frequency to class. Lifecycle policies automate transitions.",
  "metadata": {
    "conceptIds": ["s3-storage-classes-cost", "s3-lifecycle-glacier"],
    "domain": "cost-optimization",
    "level": "Associate",
    "difficulty": 0.42,
    "contentType": "reference"
  },
  "tokenEstimate": 240
}
```

### 8.4 Chunk diagrama — Multi-AZ

**chunkId:** `doc-multi-az-multi-region#0002`

```json
{
  "chunkId": "doc-multi-az-multi-region#0002",
  "documentId": "doc-multi-az-multi-region",
  "sequence": 2,
  "text": "## Multi-AZ vs Multi-Region\n\n![diagram](asset://images/multi-az-failover.png)\n\n**Multi-AZ (same region):**\n- Synchronous replication (RDS)\n- Failover automático\n- Protege contra falha de AZ\n- Latência mínima entre AZs\n\n**Multi-Region:**\n- Async replication typical\n- DR para desastre regional\n- Maior RPO possível\n- Route 53 failover routing\n\n**Exam trap:** Multi-AZ ≠ backup cross-region. Para compliance geo-redundante, precisa multi-region + CRR.",
  "metadata": {
    "conceptIds": ["multi-az-architecture", "multi-region-dr-strategies"],
    "domain": "resilience-fault-tolerance",
    "level": "Associate",
    "difficulty": 0.52,
    "contentType": "explanation",
    "hasAsset": true
  },
  "tokenEstimate": 275
}
```

---

## 9. curriculum.json — Fragmento

```json
{
  "schemaVersion": 1,
  "packId": "aws-saa",
  "concepts": [
    {
      "id": "aws-global-infrastructure",
      "title": "AWS Global Infrastructure",
      "domain": "aws-fundamentals",
      "level": "Foundational",
      "importance": 0.95,
      "estimatedMinutes": 30,
      "difficultyBase": 0.25,
      "tags": ["fundamentals", "regions"],
      "documentRefs": ["doc-aws-global-infrastructure"],
      "unlockPolicy": { "type": "root" }
    },
    {
      "id": "iam-users-roles-policies",
      "title": "IAM Users, Roles, Policies",
      "domain": "security-identity",
      "level": "Associate",
      "importance": 1.0,
      "estimatedMinutes": 45,
      "difficultyBase": 0.40,
      "tags": ["iam", "security", "exam-critical"],
      "documentRefs": ["doc-iam-fundamentals"],
      "unlockPolicy": { "type": "all_prerequisites", "minMastery": 70 }
    }
  ],
  "edges": [
    { "from": "aws-global-infrastructure", "to": "shared-responsibility-model", "type": "requires" },
    { "from": "shared-responsibility-model", "to": "iam-users-roles-policies", "type": "requires" },
    { "from": "iam-users-roles-policies", "to": "iam-policy-evaluation", "type": "requires" },
    { "from": "s3-bucket-fundamentals", "to": "s3-bucket-policies", "type": "requires" },
    { "from": "ec2-instance-types", "to": "auto-scaling-groups", "type": "requires" },
    { "from": "auto-scaling-groups", "to": "scenario-high-traffic", "type": "recommends", "weight": 0.9 },
    { "from": "rds-multi-az-read-replicas", "to": "multi-az-architecture", "type": "extends" },
    { "from": "alb-nlb-selection", "to": "cloudfront-caching", "type": "contrasts", "metadata": { "rationale": "Edge vs regional LB confusion" } }
  ]
}
```

---

## 10. Estratégia RAG exam_focused

| Query type | Boost chunks | Penalize |
|------------|--------------|----------|
| "When to use X vs Y" | reference, contrasts edges | generic intro |
| Practice question | exercise, examTip | explanation longa |
| Service deep dive | explanation + example | scenario |
| Scenario design | scenario-*, examDomain match | single-service |

---

## 11. Invariantes AWS Pack

| ID | Invariante |
|----|------------|
| INV-M10-AWS-01 | Todo conceito mapeia a ≥1 examDomain |
| INV-M10-AWS-02 | Scenario concepts têm difficultyBase ≥ 0.55 |
| INV-M10-AWS-03 | security-identity ≥ 20% do total de conceitos |
| INV-M10-AWS-04 | Chunks exercise incluem answer key ou details block |
| INV-M10-AWS-05 | metadata.examCode = SAA-C03 no manifest |

---

## 12. Critérios de Aceite

| ID | Critério |
|----|----------|
| AC-M10-02-01 | manifest aws-saa 0.9.0 válido |
| AC-M10-02-02 | 85 conceitos cobrindo 4 domínios oficiais |
| AC-M10-02-03 | Pesos domínio security ≥ 20 conceitos |
| AC-M10-02-04 | ≥15 scenario concepts com difficulty ≥ 0.55 |
| AC-M10-02-05 | rankingProfile exam_focused activo |
| AC-M10-02-06 | Chunks exam incluem examTip metadata |
| AC-M10-02-07 | Diagramas asset:// resolvem offline |
| AC-M10-02-08 | Progressão 4 fases documentada |
| AC-M10-02-09 | Grafo acíclico validado |
| AC-M10-02-10 | Pack ≤ 20 MB sem labs |

---

## 13. Referências

- [AWS SAA-C03 Exam Guide](https://d1.awsstatic.com/training-and-certification/docs-sa-assoc/AWS-Certified-Solutions-Architect-Associate_Exam-Guide.pdf)
- [00_README.md](./00_README.md)
- [05_Architecture.md](./05_Architecture.md) — overlap patterns

---

*AWS SAA-C03 Pack — preparação offline alinhada ao exam guide oficial.*
