---
title: Leaving Kubernetes: When Dedicated Servers Make More Sense
summary: Kubernetes solves problems you may not have, and hides the ones you take on when you leave. How to decide, and a small blue-green deployment with Docker Compose and Caddy.
category: Architecture
tags: Docker, Kubernetes, Deployment, Infrastructure, Reliability
editorial: 2026-08-23
published: 2026-12-27
status: published
---

A Kubernetes cluster with one application on it is not a mistake. It is often what happens when a good platform is chosen for the company you expect to become. The question worth asking later is whether you are still paying for that expectation.

In 2026, the team at Minvo moved its main backend from a managed cluster, Google Kubernetes Engine, to Docker Compose on dedicated servers. A colleague planned and carried out that migration. I build the services that run there, so I write about it as someone who deploys to both kinds of system, and not as the person who led the move.

This article is about the decision and what it hands back to you. The configuration below was written for this article and is generic. It does not show how Minvo's servers are arranged.

## What you are paying Kubernetes for

At its centre, Kubernetes is a loop. You describe the state you want, and controllers keep working until reality matches it. A container dies and is replaced. A machine dies and its work moves elsewhere. A new version rolls out while the old one still serves.

Teams adopt it for good reasons:

- several services that need to be packed onto a group of machines
- traffic that rises and falls enough to add and remove capacity
- many teams that need one way to deploy, with limits and permissions
- replacement of failed machines without waking anyone
- a wide choice of tools built on the same interface

Look at that list again for a product with one API, one worker and a predictable load. The first four may not apply. What remains is the price: a second configuration language, version upgrades on someone else's calendar, networking with several layers, and a set of concepts that everyone on call has to know.

A managed service takes away part of that work. In GKE, Google runs the control plane. You still own the manifests, the resource requests, the disruption budgets, the ingress behaviour and the bill for idle capacity.

## Three signs that the balance is off

None of these is about the size of the company.

1. **The scheduler has nothing to schedule.** If every workload fits on one machine and always runs on the same nodes, the main feature is unused.
2. **You pay for headroom twice.** Each container requests more than it uses, for safety. The nodes are sized for the requests, with room for a rollout on top.
3. **Infrastructure questions go to one person.** A platform that only one engineer understands is a risk, whatever it runs on.

The third is a warning in both directions. If one person understands the cluster now, one person will understand the servers later. Moving does not fix it. Making the system small enough to explain might.

## Compare the whole job, not the price list

Server prices are easy to compare, and they mislead. A dedicated server is cheaper per core for steady work, because you rent all of it for the month and nobody sells you elasticity. The rest of the comparison is about who does what.

| Concern | Managed Kubernetes | Dedicated servers |
| --- | --- | --- |
| A container crashes | Restarted | Restarted by Docker |
| A machine dies | Work moves to other nodes | You start it elsewhere |
| More traffic | Add nodes in minutes | Order hardware, or keep spare |
| Operating system patches | Mostly the provider | You |
| Certificates | Ingress and an add-on, or provider | The reverse proxy |
| Disk health and disk space | Provider, mostly | You |
| Load balancing across machines | Built in | You, or an extra service |
| Cost when idle | Can shrink | The same |
| Cost when busy | Grows | The same, until it is full |

Read the last two rows together. Dedicated servers suit a load that is steady and known. A workload that is quiet for 22 hours and enormous for two is what the cloud is for. The two can also be combined: a fixed base on your own machines, and rented capacity for the peaks.

Three costs are regularly left out of the comparison:

- **People's time.** Patching, monitoring, backup checks and capacity reviews take hours every month, even when nothing goes wrong.
- **Traffic between providers.** If the servers leave the cloud and the files stay in it, data that used to move for free may now be billed.
- **The spare machine.** One server is a cheaper way to be offline. Whatever you compare, include the capacity to survive losing a machine.

Then compare utilization and not capacity. Take the busiest hour of a normal week, and divide the processor time and memory that were really used by what you paid for. A cluster that is 20 percent busy may only need smaller requests and fewer nodes, which is a change of an afternoon. Do that first. It gives the servers a fair opponent, and sometimes it ends the discussion.

If the saving only exists while these points are missing from the sheet, it is not a saving. [Modernizing SaaS Infrastructure for Lower Operating Costs](/writing/modernizing-saas-infrastructure-costs) has a worked example with hours in it, and covers what else is usually on the invoice.

## Decide what must not change

Kubernetes was doing work that nobody listed, because it never failed. List it before you leave. For a web backend, the list is roughly this:

- a release must not drop requests
- a broken version must never receive traffic
- going back takes seconds and needs no build
- a process that dies comes back
- one container cannot take the memory of another
- certificates renew without anyone remembering
- staging cannot touch production data

Each becomes something you build, and something you test. The rest of this article builds the small version.

```flow
Two versions side by side. The proxy sends traffic to one.
Visitor: HTTPS request
Edge: Reverse proxy | TLS certificates
Live: Blue, current version
Idle: Green, next version | !Health check
Outside: Database | Backups on another site
```

## One application, two colours

[Blue-green deployment](https://martinfowler.com/bliki/BlueGreenDeployment.html) keeps two copies of the application. One serves. The other receives the new version, proves that it works, and then the traffic is switched.

The same Compose file is started twice, under two project names. Only the network alias differs.

```yaml
# app/compose.yaml
services:
  web:
    image: ${IMAGE:?set IMAGE}
    init: true
    restart: unless-stopped
    env_file: web.env
    cpus: 1
    mem_limit: 512m
    stop_grace_period: 20s
    healthcheck:
      test: ['CMD', 'wget', '-qO-', 'http://127.0.0.1:3000/healthz']
      interval: 5s
      timeout: 2s
      retries: 3
      start_period: 60s
      start_interval: 1s
    logging:
      options: { max-size: 20m, max-file: '5' }
    networks:
      edge:
        aliases: ['web-${COLOR:?set COLOR}']

networks:
  edge:
    external: true
```

Several lines here replace something the cluster did, and each is easy to leave out.

- **No `ports`.** The application is reachable only through the proxy. This matters more than it looks. Docker writes its own firewall rules for published ports, and its documentation warns that they [bypass `ufw`](https://docs.docker.com/engine/network/packet-filtering-firewalls/). A port you believed was closed can be open to the internet.
- **`mem_limit`.** Without it, one leaking container can push the whole machine out of memory, and the kernel chooses what to kill. It may choose the database.
- **Log limits.** The default log driver keeps everything. A full disk stops far more than logging.
- **`init: true`.** It passes signals on and cleans up child processes, so stopping works as expected.
- **`:?` in the variables.** A missing value stops the command, instead of starting a container with an empty name.

The proxy runs in its own project, so that deploying the application never touches it. Certificates and open connections stay where they are.

```yaml
# edge/compose.yaml
services:
  proxy:
    image: caddy:2
    restart: unless-stopped
    ports: ['80:80', '443:443']
    volumes:
      - ./caddy:/etc/caddy:ro
      - caddy-data:/data
    networks: [edge]

volumes:
  caddy-data:

networks:
  edge:
    external: true
```

```text
# edge/caddy/Caddyfile
shop.example.com {
	import live.caddy
}

# edge/caddy/live.caddy
reverse_proxy web-blue:3000
```

That is the whole proxy. Caddy obtains and renews certificates [by itself](https://caddyserver.com/docs/automatic-https) for a public host name, and redirects HTTP to HTTPS. The `caddy-data` volume holds the certificates and the account key, so it has to survive. A proxy that asks for new certificates on every restart will eventually meet the issuer's rate limits.

Mount the directory and not the single file. A script or an editor may replace a file instead of writing into it, and a container with the old file mounted would keep reading the old one.

## The switch

```bash
#!/usr/bin/env bash
# Usage: ./deploy.sh IMAGE
set -euo pipefail
export IMAGE="${1:?usage: ./deploy.sh IMAGE}"

live=$(sed -nE 's/^reverse_proxy web-(blue|green):3000$/\1/p' edge/caddy/live.caddy)
case "$live" in
  blue) next=green ;;
  green) next=blue ;;
  *) echo 'live.caddy names no colour: fix it by hand' >&2; exit 1 ;;
esac

app() { COLOR="$1" docker compose -f app/compose.yaml -p "shop-$1" "${@:2}"; }
point_to() {
  echo "reverse_proxy web-$1:3000" > edge/caddy/live.caddy
  docker compose -f edge/compose.yaml -p edge exec -T proxy \
    caddy reload --config /etc/caddy/Caddyfile
}

# Starts beside the live version. Nothing reaches it yet.
if ! app "$next" up -d --wait --wait-timeout 90; then
  app "$next" logs --tail 50
  app "$next" down
  echo "$next never became healthy. $live is still serving." >&2
  exit 1
fi

if ! point_to "$next"; then
  echo "reverse_proxy web-$live:3000" > edge/caddy/live.caddy
  echo "The proxy refused the change. $live is still serving." >&2
  exit 1
fi
echo "$next is live. $live keeps running, ready for a rollback."
```

The proxy knows about exactly one colour, and changing that is an explicit act. An alternative is to give Caddy both addresses and let its health checks find the one that answers. That needs no reload. It also means that "which version is live?" depends on what the proxy last observed, and I prefer to be able to read the answer in a file.

The old colour stays up. Going back is the same one-line change, so it takes as long as a reload, with nothing to pull and nothing to start. The price is memory: the machine has to hold both versions, all the time, plus the database's needs if it lives there too. And the safety net has a gap. Starting the next deployment replaces the old copy, so from then on, going further back means deploying an older image. Keep the last few on the machine.

Two things are missing on purpose. Only one deployment may run at a time, which a lock or the CI system's concurrency setting should enforce. And before the switch, you may want a request that does something real, because a health check proves only that a process answers.

### What the health check should say

It is tempting to make `/healthz` check the database. Think about what follows. If the database has a slow minute, every copy of the application reports itself as unhealthy, and the system removes the only things that could still show a useful error page. Let the check that controls traffic answer "can this process serve?", and watch dependencies with separate monitoring.

### What two copies do twice

During a release, and with this design also after it, both colours are running. Requests go to one. Anything else the process does by itself happens in both: scheduled jobs, queue consumers, cache warmers.

Move that work to a separate worker that is not blue-green, or make it take a lock in the database first. In a cluster with several replicas you would have needed this anyway. With one replica, the problem may have been there without ever showing.

### What the switch cannot undo

Both versions use one database. The new version's migration runs while the old version is still serving, and after a rollback the old version runs on the new schema. So every migration has to work with the version before it. Add columns first and remove them in a later release, once nobody could want to go back.

## Staging is a separate system

Staging and production on one server is a common economy, and mostly a fair one. Separate project names, networks and environment files keep them from finding each other by accident. The limits above keep a load test in staging from starving production, as far as CPU and memory go.

They still share a disk, a kernel, a network card and a Docker daemon. A staging job that fills the disk stops production as surely as a production job would. If the budget allows only one separation, put staging on another machine.

Give each environment its own database and its own credentials, and let the deployment refuse an image that was built for the other one. The check takes two lines, and it covers the mistake that people actually make, which is pasting the wrong name.

## Capacity is now a decision

On a cluster you can be vague and let the autoscaler correct you. On a fixed machine, write the sum down. This one is invented:

| Use on a 64 GB server | Memory |
| --- | --- |
| Operating system, Docker and monitoring | 4 GB |
| API, two colours at 4 GB | 8 GB |
| Workers, six at 4 GB | 24 GB |
| Database | 16 GB |
| Left for the file cache and surprises | 12 GB |

The useful question is not whether it fits. It is what happens when the machine beside it is gone. If two servers each run at 60 percent, neither can take over from the other, and you have two single points of failure instead of a pair. Either keep both below half, or decide in writing which work stops first. Background jobs can wait an hour. Sign-in cannot.

This design also stops scaling at a known place. A bigger server is the first answer, and it works for longer than most people expect. After that, the API can run on two machines behind a load balancer, as long as sessions and files do not live on one of them. The single writing database is the last part to move and the hardest. If you expect to need more than two or three machines for the same service, you are about to rebuild a scheduler by hand, and the cluster was the better idea.

Then watch the four things that end a server's day: memory, disk space, disk input and output, and the age of the oldest waiting job. Alert on the disk early. It fills slowly for months, and then quickly in one night.

## Backups are your job now

If a managed database is within your budget, keeping it is a perfectly good way to leave Kubernetes. Moving the stateless parts carries most of the benefit and little of the danger.

If the database does come with you, the requirements are plain and not negotiable:

- **Off the machine, and off the provider.** A backup that shares a disk, a building or an account with the original protects against fewer things than it appears to.
- **Continuous, not only nightly.** PostgreSQL can [archive its write-ahead log](https://www.postgresql.org/docs/current/continuous-archiving.html), so you can restore to a moment. With a nightly dump, a failure in the evening costs the day.
- **Out of reach of the application.** If a stolen credential can delete both the data and its backups, you have one copy.
- **Restored on a schedule.** Load the latest backup into an empty server, count rows in the important tables, and write down how long it took. That duration is your real recovery time.

A replica is not a backup. It copies a mistaken `DELETE` faithfully, within a second.

Back up what surrounds the data too: environment files, proxy configuration, and the list of steps that turn an empty server into a working one. The first rebuild tends to find whatever was once done by hand and never written down.

## High availability, honestly

Compose restarts containers on one machine. It does nothing when the machine is gone. A cluster with several nodes handles that without help, and this is the largest thing you give up.

There are steps between nothing and full redundancy:

| Setup | A machine fails | Cost |
| --- | --- | --- |
| One server and backups | Hours, while you rebuild | Lowest |
| A second server, prepared and stopped | Minutes, after someone acts | One more machine, and drills |
| Two servers behind a load balancer | Requests move by themselves | Database failover, shared sessions, more parts |

Choose a row by asking what an hour offline costs, and who will be awake. For many products the middle row is a sensible place to stay, but it has two traps. A standby that is not updated with every release is not a standby. And a switch through DNS takes at least as long as the record's lifetime, so lower that well before the day you need it.

The whole design may still have one failure domain above the machines: the same building, the same provider, the same account. Kubernetes does not remove that either, unless the nodes are spread out on purpose.

## The migration itself

The order matters more than the tools.

1. **Move staging and leave it there.** Deploy to it for a while. Every missing piece appears here: a file that existed only in a cluster secret, a job nobody mentioned, a permission that came from the platform.
2. **Run production in both places.** Bring the new environment up on production configuration, with scheduled work switched off, so that nothing runs twice.
3. **Lower the DNS lifetime** a day or more ahead.
4. **Switch, and keep the cluster.** Going back must stay a DNS change until you have been through a busy day, a release, and whatever happens once a week.
5. **Then delete the old one, completely.** Load balancers, reserved addresses, disks and registries outlive the cluster and keep being billed. Remove the manifests from the repository as well. Files that describe a system that no longer exists will mislead someone.

Between steps 2 and 5 you pay for both. Put it in the plan, or somebody will be tempted to skip step 4.

## What came back to the team

The benefits are real. There are fewer layers between a request and the process that answers it. Anyone who knows Docker can read the whole deployment. A build can stay on hardware you already have, where the cache is still warm from the last one.

In exchange, these are now yours, every month:

- security updates for the operating system and for Docker, with a restart planned
- access to the servers: who has it, through what, and what is recorded
- monitoring that runs somewhere other than the machines it monitors
- disks, logs, old images and build caches, which only ever grow
- a written procedure for the failure of each machine, tried by someone who did not write it

If nobody's name can go beside these, the managed platform is the cheaper option, whatever the invoice says.

## When to stay on Kubernetes

Stay, or move there, if:

- several teams deploy many services and need shared rules
- load changes by large factors, within minutes
- a machine must be able to fail at night without a person acting
- you need the same platform in several regions or at several providers
- your customers or auditors ask for controls you would otherwise build
- you have people who know it well, and it causes no trouble

The last one is underrated. A working cluster that the team understands is an asset. "It is more than we need" is a weak reason to replace something that nobody is struggling with.

There is also ground in between. Services that run containers without exposing a cluster take over the machines and most of the reliability, at a higher price per unit of work. For a small team without an operations habit, they are often a better destination than servers.

## What was tested

The files above ran on Docker with the official Caddy 2 image and a small Node.js server, using a local certificate in place of a public one. While two clients sent requests without pause, I deployed a good version, a version whose health check fails, and an older version as a rollback. All 4,036 requests succeeded. The broken version never received one.

A public certificate, a real failure of a machine and long-lived connections such as WebSockets were not part of that test. Reloading a proxy closes or interrupts some kinds of connection, so check yours.

## Questions to answer before you decide

1. Which features of the cluster do we use, as opposed to have?
2. Is the load steady enough to buy for the month?
3. What does the comparison look like with staff time, traffic and a spare machine in it?
4. How long may we be offline, and who acts?
5. When did we last restore a backup, and how long did it take?
6. Can someone who did not build it bring it back?

If the answers to 4, 5 and 6 are uncomfortable, fix them first, wherever you run. They are the same questions on both sides.

## References

- [Kubernetes: overview](https://kubernetes.io/docs/concepts/overview/)
- [Google Kubernetes Engine: cluster architecture](https://docs.cloud.google.com/kubernetes-engine/docs/concepts/cluster-architecture)
- [Martin Fowler: blue-green deployment](https://martinfowler.com/bliki/BlueGreenDeployment.html)
- [Docker Compose: services](https://docs.docker.com/reference/compose-file/services/)
- [Docker: resource constraints](https://docs.docker.com/engine/containers/resource_constraints/)
- [Docker: packet filtering and firewalls](https://docs.docker.com/engine/network/packet-filtering-firewalls/)
- [Caddy: automatic HTTPS](https://caddyserver.com/docs/automatic-https)
- [PostgreSQL: continuous archiving](https://www.postgresql.org/docs/current/continuous-archiving.html)
- [Google SRE book: data integrity](https://sre.google/sre-book/data-integrity/)
