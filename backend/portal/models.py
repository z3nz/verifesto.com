from django.conf import settings
from django.db import models


class Project(models.Model):
    STATUS_CHOICES = [
        ('active', 'Active'),
        ('in_review', 'In Review'),
        ('paused', 'Paused'),
        ('complete', 'Complete'),
    ]

    name = models.CharField(max_length=200)
    client = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='portal_projects',
    )
    demo_url = models.URLField(help_text='URL to display in the iframe')
    description = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='active')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']

    def __str__(self):
        return f'{self.name} ({self.client.email or self.client.username})'
