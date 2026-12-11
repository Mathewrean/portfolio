# Audit the Blast Radius of KMS Keys with Finders Keypers

*Lab platform: Cybr Hands-On Labs · Completed as part of the CyberShujaa training programme*

*CyberShujaa · AWS key dependency inventory*

This walkthrough follows my original lab report. The lab access panel, key and account identifiers, and challenge submission are not shown.

## Introduction

A single shared encryption key can sit underneath unrelated services. Looking at any one of those services won’t tell you what else depends on the key. I used Finders Keypers to map those dependencies before considering changes to the key.

## Step 1: Prepare the environment

I checked the Python and pip versions. The first command showed extra characters from pasting into the terminal; after retyping it both commands responded correctly. It was a terminal input glitch, not a missing dependency.

![Figure 1: Python environment checks](assets/images/cybershujaa/kms/figure-01.webp)

[Open full-size screenshot](assets/images/cybershujaa/kms/figure-01.webp)

## Step 2: Download the tool and install dependencies

I cloned Finders Keypers from Fog Security’s repository and installed its Python dependencies from the requirements file.

![Figure 2: Repository clone and dependency installation](assets/images/cybershujaa/kms/figure-02.webp)

[Open full-size screenshot](assets/images/cybershujaa/kms/figure-02.webp)

## Step 3: Resolve the KMS key alias

Finders Keypers needs a full key ARN, not a bare key ID or an alias ARN. I identified the customer-managed key among the AWS-managed aliases, checked my active identity, and resolved the alias to the key ARN.

```bash
aws sts get-caller-identity
aws kms list-aliases
aws kms describe-key --key-id alias/YOUR_AUDIT_KEY \
  --query 'KeyMetadata.Arn' --output text
```

The alias is a human-readable reference. The key ARN identifies the actual key and contains `key/`, not `alias/`.

## Step 4: Run the basic inventory

My first run returned “Not a valid KMS Key ARN” because I had typed `rn:aws:kms:` instead of `arn:aws:kms:`. After correcting the typo, the tool reported three resource types tied to the key: an S3 bucket, a DynamoDB table, and a Secrets Manager secret. It also printed errors for other service modules. A real audit should check whether each error means no resources, an API or region limitation, or missing permissions, rather than assuming that the inventory is exhaustive.

```bash
python3 finders_keypers.py --keyarn "$KEY_ARN"
```

## Step 5: Run the verbose inventory

I repeated the scan with `--verbose` to collect the service name, resource type, ARN and encryption context. This is the useful audit deliverable: it shows why each service depends on the key and gives the operations team an inventory for change planning.

```bash
python3 finders_keypers.py --keyarn "$KEY_ARN" --verbose
```

## Step 6: Assess the blast radius

| Key change | What to check |
| --- | --- |
| Disable | Requests that need the disabled key can fail across all three services. Don’t assume an alternate key will take over. |
| Schedule deletion | Confirm the waiting period and dependencies. Once deletion is permanent, ciphertext that still depends on that key cannot be recovered with it. |
| Rotate backing material | Automatic rotation of a supported KMS key preserves old key material for decryption. It does not automatically migrate resources to a different key. |
| Restrict the key policy | Check IAM principals, service integrations and grants. A resource permission can be unchanged while operations requiring KMS are denied. |

## Conclusion

Working through disabling, deleting, rotating and restricting the key made the stakes concrete. In this lab, a change to one key meant a potential change to three separate services. I would use the inventory as the starting point for a real audit, verify scope and permissions, and review the changes with the owners of each dependent resource.
