package httpx

import (
	"sync"
	"time"
)

// RateLimiter ist ein einfacher In-Memory-Limiter für Login und 2FA.
// Für mehrere Server-Instanzen würde man später Redis verwenden.
type RateLimiter struct {
	mu       sync.Mutex
	attempts map[string][]time.Time
}

// NewRateLimiter initialisiert den Limiter.
func NewRateLimiter() *RateLimiter {
	return &RateLimiter{attempts: make(map[string][]time.Time)}
}

// Allow prüft, ob im Zeitfenster noch ein Versuch frei ist.
func (l *RateLimiter) Allow(key string, limit int, window time.Duration) bool {
	l.mu.Lock()
	defer l.mu.Unlock()

	cutoff := time.Now().Add(-window)
	kept := l.attempts[key][:0]
	for _, attempt := range l.attempts[key] {
		if attempt.After(cutoff) {
			kept = append(kept, attempt)
		}
	}
	if len(kept) >= limit {
		l.attempts[key] = kept
		return false
	}
	l.attempts[key] = append(kept, time.Now())
	l.prune(cutoff)
	return true
}

// prune verhindert unbegrenztes Wachstum durch viele wechselnde Schlüssel.
func (l *RateLimiter) prune(cutoff time.Time) {
	if len(l.attempts) <= 4096 {
		return
	}
	for key, entries := range l.attempts {
		fresh := entries[:0]
		for _, entry := range entries {
			if entry.After(cutoff) {
				fresh = append(fresh, entry)
			}
		}
		if len(fresh) == 0 {
			delete(l.attempts, key)
		} else {
			l.attempts[key] = fresh
		}
	}
}

// Reset entfernt alle Versuche, z. B. nach erfolgreichem Login.
func (l *RateLimiter) Reset(key string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	delete(l.attempts, key)
}
