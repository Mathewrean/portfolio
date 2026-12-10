# What Breaks If This KMS Key Is Disabled?

I started this CyberShujaa audit exercise with a KMS alias. What I needed was a dependency map: which resources relied on the underlying key, and what a change to that key would mean for each resource. I resolved the alias to its ARN and used Finders Keypers to inventory the services in scope. The lab inventory included an S3 bucket, a DynamoDB table, and a Secrets Manager secret.

## Treat a key change as a service change

I mapped the three dependencies to separate owners and verification steps. I would record scope, Region, resource, key, service owner, and last verification time in a real audit. A tool’s output is not proof of completeness outside its covered services and permissions.

| Proposed change | What I’d verify first |
| --- | --- |
| Disable the key | Which workloads need a new encrypt or decrypt operation, and whether the owners can tolerate the interruption |
| Schedule deletion | Whether anything still depends on the key, including backups and recovery paths |
| Rotate key material | Whether the key is eligible, and whether the plan is rotation of the same key or moving workloads to a different key |
| Restrict access | Which principals and service integrations need the affected operations |

I would not disable or schedule deletion as a test against a shared production key. Start with a dependency inventory, verify entries with owners, and test changes on a non-production workload with a rollback plan. The question to put in a change request is not “Is this one key safe to change?” It is “Which three workloads will notice?”

[AWS: Managing KMS keys](https://docs.aws.amazon.com/kms/latest/developerguide/managing-keys.html) · [AWS: Rotating KMS keys](https://docs.aws.amazon.com/kms/latest/developerguide/rotate-keys.html)
