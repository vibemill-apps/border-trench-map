import os
from flask import Flask, render_template, request, jsonify
from flask_sqlalchemy import SQLAlchemy
from datetime import date

app = Flask(__name__)
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'dev-secret-key')
app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get('DATABASE_URL', 'sqlite:///data.db')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
db = SQLAlchemy(app)


class Point(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    lat = db.Column(db.Float, nullable=False)
    lng = db.Column(db.Float, nullable=False)
    name = db.Column(db.String(200), nullable=False)
    category = db.Column(db.String(50), nullable=False)
    status = db.Column(db.String(50), nullable=False)
    description = db.Column(db.Text, default='')
    date = db.Column(db.Date, nullable=True)


def seed_data():
    if Point.query.count() == 0:
        points = [
            Point(lat=-18.4746, lng=-70.2978,
                  name='Arica Trench Construction Site',
                  category='Trench', status='Under Construction',
                  description='President Kast oversaw the start of trench digging along the Peru border near Arica on March 16, 2026.',
                  date=date(2026, 3, 16)),
            Point(lat=-18.4780, lng=-70.3050,
                  name='Arica Border Checkpoint',
                  category='Checkpoint', status='Active',
                  description='Main border crossing with Peru, now with increased military presence as part of the Border Shield plan.',
                  date=date(2026, 3, 1)),
            Point(lat=-19.2759, lng=-68.6383,
                  name='Colchane Migrant Camp',
                  category='Migrant Camp', status='Active',
                  description='Migrants waiting to cross into Chile from Bolivia, many seeking asylum. Conditions described as dire by humanitarian groups.',
                  date=date(2025, 12, 1)),
            Point(lat=-19.2800, lng=-68.6400,
                  name='Colchane Border Barrier Segment',
                  category='Barrier', status='Planned',
                  description='Proposed extension of the border barrier near Colchane, part of the second phase of the Border Shield.',
                  date=date(2026, 6, 1)),
            Point(lat=-18.3500, lng=-70.2500,
                  name='Tacna-Arica Protest Site',
                  category='Protest', status='Active',
                  description='Protests against border militarization near the Peru-Chile border, with demonstrators calling for humanitarian corridors.',
                  date=date(2026, 3, 20)),
            Point(lat=-22.4500, lng=-68.9200,
                  name='Calama Desert Trench',
                  category='Trench', status='Planned',
                  description='Planned trench in the Atacama Desert to deter crossings, part of the ambitious border shield infrastructure.',
                  date=date(2026, 7, 1)),
            Point(lat=-17.6000, lng=-69.4500,
                  name='Visviri Remote Checkpoint',
                  category='Checkpoint', status='Active',
                  description='Remote border post with Peru, often used by smugglers and irregular migrants according to authorities.',
                  date=date(2025, 6, 15)),
        ]
        db.session.add_all(points)
        db.session.commit()


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/api/points')
def get_points():
    category = request.args.get('category')
    status = request.args.get('status')
    search = request.args.get('search')
    query = Point.query
    if category:
        query = query.filter(Point.category == category)
    if status:
        query = query.filter(Point.status == status)
    if search:
        query = query.filter(Point.name.ilike(f'%{search}%'))
    points = query.all()
    return jsonify([
        {
            'id': p.id,
            'lat': p.lat,
            'lng': p.lng,
            'name': p.name,
            'category': p.category,
            'status': p.status,
            'description': p.description,
            'date': p.date.isoformat() if p.date else None
        } for p in points
    ])


if __name__ == '__main__':
    with app.app_context():
        db.create_all()
        seed_data()
    app.run(debug=True)
# trying
# not sure why
# good enough
