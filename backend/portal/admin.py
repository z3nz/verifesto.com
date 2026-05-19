from django.contrib import admin

from .models import Project


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ('name', 'client', 'status', 'demo_url', 'updated_at')
    list_filter = ('status', 'client')
    search_fields = ('name', 'client__username', 'client__email', 'demo_url')
    readonly_fields = ('created_at', 'updated_at')
    fieldsets = (
        (None, {'fields': ('name', 'client', 'status', 'demo_url', 'description')}),
        ('Timestamps', {'fields': ('created_at', 'updated_at')}),
    )
