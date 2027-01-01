<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Classroom extends Model
{
    protected $fillable = ['name', 'level_order'];

    protected function casts(): array
    {
        return [
            'level_order' => 'integer',
        ];
    }

    public function students()
    {
        return $this->hasMany(Student::class);
    }

    public function subjects()
    {
        return $this->hasMany(Subject::class);
    }

    public function fees()
    {
        return $this->hasMany(Fee::class);
    }

    public function nextLevel()
    {
        return self::where('level_order', '>', $this->level_order)
            ->orderBy('level_order', 'asc')
            ->first();
    }
}
