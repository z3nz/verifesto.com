from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

from portal.models import Project

User = get_user_model()


class Command(BaseCommand):
    help = 'Seed the portal with a client user and project (default: Fadden).'

    def add_arguments(self, parser):
        parser.add_argument('--email', default='client@fadden.com')
        parser.add_argument('--username', default='fadden')
        parser.add_argument('--password', default='fadden-demo-2026')
        parser.add_argument('--first-name', default='Fadden')
        parser.add_argument('--last-name', default='Demo')
        parser.add_argument('--project-name', default='Fadden Demo')
        parser.add_argument(
            '--demo-url',
            default='https://fadden-demo.example.com',
            help='URL displayed in the portal iframe.',
        )
        parser.add_argument(
            '--description',
            default='Fadden client demo — live preview embedded for client review.',
        )

    def handle(self, *args, **opts):
        user, user_created = User.objects.get_or_create(
            username=opts['username'],
            defaults={
                'email': opts['email'],
                'first_name': opts['first_name'],
                'last_name': opts['last_name'],
            },
        )
        # Always (re)set the password so the seed is idempotent and predictable.
        user.set_password(opts['password'])
        user.email = opts['email']
        user.first_name = opts['first_name']
        user.last_name = opts['last_name']
        user.save()

        project, project_created = Project.objects.get_or_create(
            name=opts['project_name'],
            client=user,
            defaults={
                'demo_url': opts['demo_url'],
                'description': opts['description'],
                'status': 'active',
            },
        )
        if not project_created:
            project.demo_url = opts['demo_url']
            project.description = opts['description']
            project.save()

        verb_user = 'Created' if user_created else 'Updated'
        verb_project = 'Created' if project_created else 'Updated'
        self.stdout.write(self.style.SUCCESS(
            f'{verb_user} client {user.username} ({user.email}) — '
            f'{verb_project} project "{project.name}" (id={project.pk}).'
        ))
        self.stdout.write(self.style.WARNING(
            f'Password: {opts["password"]} — share securely.'
        ))
