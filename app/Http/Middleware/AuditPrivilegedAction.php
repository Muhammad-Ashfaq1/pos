<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class AuditPrivilegedAction
{
    public function handle(Request $request, Closure $next): Response
    {
        $actor = $request->user();
        $route = $request->route();
        $subject = $route->parameter('order') ?? $route->parameter('role') ?? $route->parameter('tenant');
        $row = [
            'actor_id' => $actor->id, 'tenant_id' => $actor->tenant_id ?? ($subject instanceof \App\Models\Tenant ? $subject->id : null),
            'subject_type' => $subject instanceof Model ? strtolower(class_basename($subject)) : null,
            'subject_id' => $subject instanceof Model ? $subject->getKey() : null,
        ];
        if ($request->routeIs('*.roles.save', '*.permissions.sync')) {
            $row['subject_type'] = 'role';
            $row['subject_id'] = $request->integer('role_id') ?: ($request->integer('id') ?: null);
        }
        $record = function (string $outcome) use ($row, $route) {
            DB::table('privileged_audit_events')->insert($row + [
                'action' => $route->getName().'.'.$outcome, 'created_at' => now(),
            ]);
        };
        $record('requested');
        $response = $next($request);
        $record($response->getStatusCode() < 400 ? 'completed' : 'rejected');
        return $response;
    }
}
